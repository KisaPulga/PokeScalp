import { z } from "zod";
import { FLUX } from "./operation.schema";
import { PERIODES } from "@/lib/stats";

// Filtres du dashboard (lus dans l'URL ; une valeur invalide revient au défaut).
export const dashboardFiltresSchema = z.object({
  flux: z.enum(["tout", ...FLUX]).catch("tout"),
  periode: z.enum(PERIODES).catch("annee"),
  annee: z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
});

export type DashboardFiltres = z.output<typeof dashboardFiltresSchema>;
