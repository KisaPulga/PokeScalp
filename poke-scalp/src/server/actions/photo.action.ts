"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { LANGUES } from "@/lib/langue";
import type { PhotoCatalogue } from "@/lib/photo";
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
