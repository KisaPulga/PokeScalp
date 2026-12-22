import "server-only";
import { operationRepository } from "../repositories/operation.repository";
import { throwIfDbError } from "../error";
import type { LigneStats } from "@/lib/dashboard";

export const dashboardService = {
  // Toutes les opérations, réduites à ce que les statistiques utilisent : une seule lecture pour l'accueil,
  // les niveaux et le dashboard (calculs dans src/lib/dashboard.ts).
  async lignes(): Promise<LigneStats[]> {
    const { data, error } = await operationRepository.listPourStats();
    throwIfDbError(error);
    return (data ?? []).map((o) => ({ ...o, prix_unitaire: Number(o.prix_unitaire), cout_lie: Number(o.cout_lie ?? 0) }));
  },
};
