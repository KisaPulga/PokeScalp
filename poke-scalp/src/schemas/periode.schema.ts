import { z } from "zod";

// Semaine (lundi « AAAA-MM-JJ »), mois (« AAAA-MM ») ou année précis, lus dans l'URL.
// Une valeur invalide est ignorée : la période d'aujourd'hui est alors prise (sans année : les 12 derniers mois).
export const choixPeriodeSchema = z.object({
  semaine: z.iso.date().optional().catch(undefined),
  mois: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional()
    .catch(undefined),
  annee: z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
});
