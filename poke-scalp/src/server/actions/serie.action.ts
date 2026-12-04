"use server";

import { z } from "zod";
import { serieService } from "../services/serie.service";
import { requireUser } from "../services/user.service";
import { BusinessError } from "../error";
import { idSchema, serieSchema } from "@/schemas/serie.schema";
import type { Tables } from "@/types/database.types";

// Une server action est appelable par n'importe qui depuis le navigateur :
// on vérifie toujours la connexion et on valide toujours les données.

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  await requireUser();
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof BusinessError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0].message };
    throw e;
  }
}

export async function getAllSeries(): Promise<ActionResult<Tables<"serie">[]>> {
  return run(() => serieService.getAll());
}

export async function createSerie(input: unknown): Promise<ActionResult<Tables<"serie">>> {
  return run(() => serieService.create(serieSchema.parse(input)));
}

export async function updateSerie(id: unknown, input: unknown): Promise<ActionResult<Tables<"serie">>> {
  return run(() => serieService.update(idSchema.parse(id), serieSchema.parse(input)));
}

export async function deleteSerie(id: unknown): Promise<ActionResult<Tables<"serie">>> {
  return run(() => serieService.delete(idSchema.parse(id)));
}
