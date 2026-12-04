"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { idSchema, serieSchema } from "@/schemas/serie.schema";
import type { Tables } from "@/types/database.types";
import { serieService } from "../services/serie.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

// Une server action est appelable par n'importe qui depuis le navigateur :
// on vérifie toujours la connexion et on valide toujours les données.
// (Les droits admin sont vérifiés par la RLS de la base.)

export async function getAllSeries(): Promise<ActionResult<Tables<"serie">[]>> {
  await requireUser();
  return validated(z.void(), undefined, () => serieService.getAll());
}

export async function createSerie(input: unknown): Promise<ActionResult<Tables<"serie">>> {
  await requireUser();
  return validated(serieSchema, input, (data) => serieService.create(data));
}

export async function updateSerie(id: unknown, input: unknown): Promise<ActionResult<Tables<"serie">>> {
  await requireUser();
  return validated(z.object({ id: idSchema, data: serieSchema }), { id, data: input }, ({ id, data }) =>
    serieService.update(id, data)
  );
}

export async function deleteSerie(id: unknown): Promise<ActionResult<Tables<"serie">>> {
  await requireUser();
  return validated(idSchema, id, (id) => serieService.delete(id));
}
