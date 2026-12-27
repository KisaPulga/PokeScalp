import { z } from "zod";
import { LANGUES } from "@/lib/langue";
import { PHOTO_PERSO_MAX_OCTETS } from "@/lib/photo";

export const photoScanSchema = z
  .instanceof(Blob, { error: "Photo manquante" })
  .refine((p) => p.type === "image/jpeg" && p.size > 0, "Cette photo ne peut pas être lue.")
  .refine((p) => p.size <= PHOTO_PERSO_MAX_OCTETS, "Photo trop lourde");

const texte = z.string().trim().min(1).max(60).nullable().catch(null);

// Réponse de l'IA : rien n'est sûr, un champ inattendu devient vide.
export const lectureSchema = z.object({
  nom: texte,
  numero: texte,
  code: texte,
  langue: z.enum(LANGUES).catch("fr"),
});

export const reponseIaSchema = z.object({ choices: z.tuple([z.object({ message: z.object({ content: z.string() }) })], z.unknown()) });
