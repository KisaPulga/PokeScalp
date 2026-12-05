import { z } from "zod";

export const idSchema = z.uuid("Identifiant invalide");

export const serieSchema = z.object({
  nom: z.string().trim().min(1, "Nom requis").max(100, "Nom : 100 caractères maximum"),
  code: z.string().trim().max(10, "Code : 10 caractères maximum").nullable(),
  id_bloc: z.uuid().nullable(),
  date_sortie: z.iso.date().nullable(),
  nb_cartes: z.number().int().min(1).nullable(),
});
