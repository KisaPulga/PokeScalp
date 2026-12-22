import "server-only";
import { cache } from "react";
import { operationRepository } from "../repositories/operation.repository";
import { throwIfDbError } from "../error";
import { arrondi } from "@/lib/fifo";
import { periodeChoisie, selectsPeriode } from "@/lib/periode";
import { type Repartition, aujourdhuiParis, calculerStats, intervalle, stockParCategorie } from "@/lib/stats";
import type { DashboardFiltres } from "@/schemas/dashboard.schema";

export type Dashboard = Awaited<ReturnType<typeof dashboardService.get>>;

type LigneStats = NonNullable<Awaited<ReturnType<typeof operationRepository.listPourStats>>["data"]>[number];

const versStats = (lignes: LigneStats[]) =>
  lignes.map((o) => ({ ...o, prix_unitaire: Number(o.prix_unitaire), cout_lie: Number(o.cout_lie ?? 0) }));

export const dashboardService = {
  async get(filtres: DashboardFiltres) {
    const flux = filtres.flux === "tout" ? undefined : filtres.flux;
    const aujourdhui = aujourdhuiParis();

    const premiere = await operationRepository.premiereDate(flux);
    throwIfDbError(premiere.error);
    const premiereDate = premiere.data?.date_operation ?? null;

    // Semaine, mois ou année précis : proposés de la première opération à aujourd'hui (le plus récent d'abord).
    const choisie = periodeChoisie(filtres, premiereDate, aujourdhui);
    const selects = selectsPeriode(filtres.periode, choisie, premiereDate, aujourdhui);

    const inter = intervalle(filtres.periode, choisie, aujourdhui, premiereDate);
    const [operations, stock, toutesOperations] = await Promise.all([
      operationRepository.listPourStats({ flux, debut: inter.debut, fin: inter.fin }),
      operationRepository.listStock({ flux }),
      // Scalp ou collection : le bénéfice de la jauge « Non vendu » reste celui de tous les flux.
      flux ? operationRepository.listPourStats({ debut: inter.debut, fin: inter.fin }) : null,
    ]);
    throwIfDbError(operations.error);
    throwIfDbError(stock.error);
    if (toutesOperations) throwIfDbError(toutesOperations.error);

    const { points, totaux } = calculerStats(versStats(operations.data ?? []), inter);
    const beneficeTousFlux = toutesOperations
      ? calculerStats(versStats(toutesOperations.data ?? []), inter).totaux.benefice
      : totaux.benefice;
    const categories = stockParCategorie(stock.data ?? []);

    return {
      vide: premiereDate === null,
      intervalle: inter,
      choisie,
      selects,
      points,
      totaux,
      beneficeTousFlux,
      stock: {
        categories,
        quantite: categories.reduce((s, c) => s + c.quantite, 0),
        valeur: arrondi(categories.reduce((s, c) => s + c.valeur, 0)),
      },
    };
  },

  // Depuis le début : bénéfice de tous les flux (même chiffre que le dashboard sur « Total » et « Tout »), qui donne
  // le niveau, et non-vendu de chaque flux. En cache le temps d'une requête : l'accueil s'en sert deux fois.
  depuisLeDebut: cache(async () => {
    const premiere = await operationRepository.premiereDate();
    throwIfDbError(premiere.error);
    if (!premiere.data) return { benefice: 0, nonVendu: { tout: 0, scalp: 0, collection: 0 } };
    const aujourdhui = aujourdhuiParis();
    const choisie = periodeChoisie({}, premiere.data.date_operation, aujourdhui);
    const inter = intervalle("tout", choisie, aujourdhui, premiere.data.date_operation);
    const { data, error } = await operationRepository.listPourStats({ debut: inter.debut, fin: inter.fin });
    throwIfDbError(error);
    const lignes = data ?? [];
    const { benefice, repartition } = calculerStats(versStats(lignes), inter).totaux;
    const nonVendu = (r: Repartition) => arrondi(r.ouvert + r.restant);
    const nonVenduDe = (flux: "scalp" | "collection") =>
      nonVendu(calculerStats(versStats(lignes.filter((o) => o.flux === flux)), inter).totaux.repartition);
    return {
      benefice,
      nonVendu: { tout: nonVendu(repartition), scalp: nonVenduDe("scalp"), collection: nonVenduDe("collection") },
    };
  }),
};
