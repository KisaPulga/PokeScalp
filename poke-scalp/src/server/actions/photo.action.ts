"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { PHOTO_PERSO, type PhotoCatalogue } from "@/lib/photo";
import { photoPersoService } from "../services/photo-perso.service";
import { photoService } from "../services/photo.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

const catalogueSchema = z.object({
  id_serie: z.uuid(),
  genre: z.enum(["carte", "scelle"]),
});

// Photos proposées pour un article d'une extension (cartes ou produits scellés).
export async function photosSerieAction(input: unknown): Promise<ActionResult<PhotoCatalogue[]>> {
  await requireUser();
  return validated(catalogueSchema, input, ({ id_serie, genre }) => photoService.catalogue(id_serie, genre));
}

// Photo prise par l'utilisateur (déjà compressée par le navigateur) : enregistrée dans son dossier privé.
// Renvoie son chemin (à enregistrer avec l'opération) et un lien d'aperçu.
export async function deposerPhotoAction(formData: FormData): Promise<ActionResult<{ chemin: string; url: string | null }>> {
  const user = await requireUser();
  return validated(z.instanceof(File, { error: "Aucune photo reçue" }), formData.get("photo"), async (fichier) => {
    const chemin = await photoPersoService.deposer(user.id, fichier);
    const liens = await photoPersoService.liens([chemin]);
    return { chemin, url: liens.get(chemin) ?? null };
  });
}

// Photo envoyée puis remplacée avant d'enregistrer l'opération : on la supprime.
// Seul le dossier de l'utilisateur est accessible (vérifié ici et par la RLS du stockage).
export async function supprimerPhotoAction(chemin: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const schema = z.string().regex(PHOTO_PERSO).refine((c) => c.startsWith(`${user.id}/`), "Photo introuvable");
  return validated(schema, chemin, (c) => photoPersoService.supprimer([c]));
}
