import { z } from "zod";

const nom = z.string().trim().min(1, "Nom obligatoire").max(120, "120 caractères maximum");

// Valider un article (en le renommant au passage) ou seulement le renommer.
export const articleNomSchema = z.object({ id: z.uuid(), nom });

// Fusionner un article dans un autre, déjà validé : ses opérations passent sur la cible.
export const fusionSchema = z
  .object({ id_source: z.uuid(), id_cible: z.uuid({ error: "Choisis l'article qui le remplace" }) })
  .refine((v) => v.id_source !== v.id_cible, { message: "Choisis un autre article", path: ["id_cible"] });
