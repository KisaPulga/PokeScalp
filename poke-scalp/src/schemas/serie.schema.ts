import { z } from "zod";

export const idSchema = z.coerce.number().int().positive("Identifiant invalide");

export const serieSchema = z.object({
  libelle: z.string().trim().min(1, "Libellé requis").max(100, "Libellé : 100 caractères maximum"),
});
