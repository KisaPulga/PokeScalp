import "server-only";
import { operationRepository } from "../repositories/operation.repository";
import { throwIfDbError } from "../error";
import { arrondi } from "@/lib/fifo";
import { aujourdhuiParis, calculerStats, intervalle, stockParCategorie } from "@/lib/stats";
import type { DashboardFiltres } from "@/schemas/dashboard.schema";

export type Dashboard = Awaited<ReturnType<typeof dashboardService.get>>;

export const dashboardService = {
  async get(filtres: DashboardFiltres) {
    const flux = filtres.flux === "tout" ? undefined : filtres.flux;
    const aujourdhui = aujourdhuiParis();
    const anneeCourante = Number(aujourdhui.slice(0, 4));

    const premiere = await operationRepository.premiereDate(flux);
    throwIfDbError(premiere.error);
    const premiereDate = premiere.data?.date_operation ?? null;

    // Années proposées : de la première opération à aujourd'hui (la plus récente d'abord).
    const premiereAnnee = Math.min(premiereDate ? Number(premiereDate.slice(0, 4)) : anneeCourante, anneeCourante);
    const annees = Array.from({ length: anneeCourante - premiereAnnee + 1 }, (_, i) => anneeCourante - i);
    const annee = filtres.annee && annees.includes(filtres.annee) ? filtres.annee : anneeCourante;

    const inter = intervalle(filtres.periode, annee, aujourdhui, premiereDate);
    const [operations, stock] = await Promise.all([
      operationRepository.listPourStats({ flux, debut: inter.debut, fin: inter.fin }),
      operationRepository.listStock({ flux }),
    ]);
    throwIfDbError(operations.error);
    throwIfDbError(stock.error);

    const { points, totaux } = calculerStats(
      (operations.data ?? []).map((o) => ({ ...o, prix_unitaire: Number(o.prix_unitaire), cout_lie: Number(o.cout_lie ?? 0) })),
      inter
    );
    const categories = stockParCategorie(stock.data ?? []);

    return {
      vide: premiereDate === null,
      intervalle: inter,
      annee,
      annees,
      points,
      totaux,
      stock: {
        categories,
        quantite: categories.reduce((s, c) => s + c.quantite, 0),
        valeur: arrondi(categories.reduce((s, c) => s + c.valeur, 0)),
      },
    };
  },
};
