"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { estimationSchema, jetonCotesSchema, prixViseSchema } from "@/schemas/cote.schema";
import { BusinessError } from "../error";
import { rafraichir } from "../rafraichir";
import { estAdmin } from "../services/admin.service";
import { coteService } from "../services/cote.service";
import { releveService } from "../services/releve.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

// Valeur d'un de mes articles, écrite à la main (la base vérifie qu'il est à moi).
export async function estimerAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  const result = await validated(estimationSchema, input, ({ id_operation, valeur }) => coteService.estimer(id_operation, valeur));
  if (result.ok) rafraichir();
  return result;
}

// Prix auquel je veux vendre un de mes articles (la base vérifie qu'il est à moi).
export async function viserAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  const result = await validated(prixViseSchema, input, ({ ids, valeur }) => coteService.viser(ids, valeur));
  if (result.ok) rafraichir();
  return result;
}

export async function creerJetonCotesAction(): Promise<ActionResult<string>> {
  await requireUser();
  const result = await validated(z.undefined(), undefined, () => coteService.creerJeton());
  if (result.ok) rafraichir();
  return result;
}

// Relevé des prix lancé à la main par un admin.
export async function releverPrixAction() {
  await requireUser();
  const result = await validated(z.undefined(), undefined, async () => {
    if (!(await estAdmin())) throw new BusinessError("Réservé aux administrateurs.");
    const jeton = jetonCotesSchema.safeParse(process.env.CRON_SECRET);
    if (!jeton.success) throw new BusinessError("CRON_SECRET n'est pas encore réglé dans Vercel.");
    return releveService.relever(jeton.data, 220_000);
  });
  if (result.ok) rafraichir();
  return result;
}
