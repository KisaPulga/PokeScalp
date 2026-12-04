import { z } from "zod";

export const idSchema = z.uuid("Identifiant invalide");

export const serieSchema = z.object({
  libelle_court: z.string().trim().min(1, "Libellé court requis").max(20, "Libellé court : 20 caractères maximum"),
  libelle_long: z.string().trim().min(1, "Libellé long requis").max(100, "Libellé long : 100 caractères maximum"),
});
