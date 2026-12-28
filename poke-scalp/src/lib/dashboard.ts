// Chiffres du dashboard et de l'accueil, à partir de toutes les opérations (fonctions pures).
// Le navigateur s'en sert aussi : changer de flux ou de période ne demande rien au serveur.
import { arrondi } from "./fifo";
import { periodeChoisie, selectsPeriode } from "./periode";
import { type OperationStat, type Repartition, calculerStats, intervalle, stockParCategorie } from "./stats";
import type { DashboardFiltres } from "@/schemas/dashboard.schema";
import type { Enums } from "@/types/database.types";

export type LigneStats = OperationStat & {
  flux: Enums<"flux_operation">;
  type_libelle: string;
  afficher_collection: boolean;
  prix_booster: number | null;
};

// lignes : toutes les opérations de l'utilisateur, de la plus ancienne à la plus récente.
export function calculerDashboard(lignes: LigneStats[], filtres: DashboardFiltres, aujourdhui: string) {
  const duFlux = filtres.flux === "tout" ? lignes : lignes.filter((o) => o.flux === filtres.flux);
  const premiereDate = duFlux[0]?.date_operation ?? null;

  // Semaine, mois ou année précis : proposés de la première opération à aujourd'hui (le plus récent d'abord).
  const choisie = periodeChoisie(filtres, premiereDate, aujourdhui);
  const inter = intervalle(filtres.periode, choisie, aujourdhui, premiereDate);
  const { points, totaux } = calculerStats(duFlux, inter);
  // Stock actuel : tous les achats, quelle que soit leur date.
  const categories = stockParCategorie(
    duFlux.flatMap((o) => (o.type_operation === "achat" ? [{ ...o, quantite_restante: o.quantite_restante ?? 0 }] : []))
  );

  return {
    vide: premiereDate === null,
    intervalle: inter,
    choisie,
    selects: selectsPeriode(filtres.periode, choisie, premiereDate, aujourdhui),
    points,
    // Total : les mêmes cases du graphique, sans les opérations Random.
    pointsSansRandom:
      filtres.flux === "tout" ? calculerStats(lignes.filter((o) => o.flux !== "random"), inter).points : points,
    totaux,
    // Scalp, collection ou random : le bénéfice de la jauge « Non vendu » reste celui de tous les flux.
    beneficeTousFlux: filtres.flux === "tout" ? totaux.benefice : calculerStats(lignes, inter).totaux.benefice,
    stock: {
      categories,
      quantite: categories.reduce((s, c) => s + c.quantite, 0),
      valeur: arrondi(categories.reduce((s, c) => s + c.valeur, 0)),
    },
  };
}

// Depuis le début : bénéfice de tous les flux (même chiffre que le dashboard sur « Total » et « Tout »), qui donne
// le niveau, et non-vendu de chaque flux.
export function bilanDepuisLeDebut(lignes: LigneStats[], aujourdhui: string) {
  const premiereDate = lignes[0]?.date_operation ?? null;
  const inter = intervalle("tout", periodeChoisie({}, premiereDate, aujourdhui), aujourdhui, premiereDate);
  const { benefice, repartition } = calculerStats(lignes, inter).totaux;
  const nonVendu = (r: Repartition) => arrondi(r.ouvert + r.restant);
  const nonVenduDe = (flux: LigneStats["flux"]) =>
    nonVendu(calculerStats(lignes.filter((o) => o.flux === flux), inter).totaux.repartition);
  return {
    benefice,
    nonVendu: {
      tout: nonVendu(repartition),
      scalp: nonVenduDe("scalp"),
      collection: nonVenduDe("collection"),
      random: nonVenduDe("random"),
    },
  };
}
