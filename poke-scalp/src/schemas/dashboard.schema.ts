import { z } from "zod";
import { FLUX } from "./operation.schema";
import { PERIODES } from "@/lib/periode";
import { choixPeriodeSchema } from "./periode.schema";

// Filtres du dashboard (lus dans l'URL ; une valeur invalide revient au défaut).
export const dashboardFiltresSchema = z.object({
  flux: z.enum(["tout", ...FLUX]).catch("tout"),
  periode: z.enum(PERIODES).catch("annee"),
  ...choixPeriodeSchema.shape,
});

export type DashboardFiltres = z.output<typeof dashboardFiltresSchema>;
