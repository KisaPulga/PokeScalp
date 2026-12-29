"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { LANGUES } from "@/lib/langue";
import type { PhotoCatalogue } from "@/lib/photo";
import type { NumeroCarte } from "@/lib/selection";
import { photoService } from "../services/photo.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

const catalogueSchema = z.object({
  id_serie: z.uuid(),
  genre: z.enum(["carte", "scelle"]),
  langue: z.enum(LANGUES),
});

// Photos proposées pour un article d'une extension (cartes ou produits scellés).
export async function photosSerieAction(input: unknown): Promise<ActionResult<PhotoCatalogue[]>> {
  await requireUser();
  return validated(catalogueSchema, input, ({ id_serie, genre, langue }) =>
    photoService.catalogue(id_serie, genre, langue)
  );
}

const numerosSchema = z
  .array(
    z.object({
      id_serie: z.uuid(),
      langue: z.enum(LANGUES),
      nom_libre: z.string().max(120).nullable(),
      image_catalogue: z.string().max(300).nullable(),
    })
  )
  .max(500);

// Numéros écrits sur les cartes d'une annonce.
export async function numerosCartesAction(input: unknown): Promise<ActionResult<(NumeroCarte | null)[]>> {
  await requireUser();
  return validated(numerosSchema, input, (cartes) => photoService.numeros(cartes));
}
