import { z } from "zod";

const dateSchema = z.iso.date("Date invalide").refine((d) => d >= "2000-01-01" && d <= "2100-12-31", "Date invalide");

export const abonnementSchema = z
  .object({
    nom: z.string().trim().min(1, "Indique un nom").max(60, "60 caractères maximum"),
    prix_mois: z
      .number({ error: "Indique un prix" })
      .min(0.01, "Indique un prix")
      .max(99_999.99, "Prix trop grand")
      .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "2 décimales maximum"),
    date_debut: dateSchema,
    // "" : toujours en cours.
    date_fin: z.union([z.literal(""), dateSchema], { error: "Date invalide" }),
  })
  .refine((a) => a.date_fin === "" || a.date_fin >= a.date_debut, { path: ["date_fin"], message: "Avant la date de début" });

export type AbonnementValues = z.output<typeof abonnementSchema>;

export const idAbonnementSchema = z.uuid();
