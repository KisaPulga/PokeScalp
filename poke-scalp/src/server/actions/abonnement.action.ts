"use server";

import type { ActionResult } from "@/lib/action-result";
import { abonnementSchema, idAbonnementSchema } from "@/schemas/abonnement.schema";
import { rafraichir } from "../rafraichir";
import { abonnementService } from "../services/abonnement.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

// id null : nouvel abonnement.
export async function enregistrerAbonnementAction(id: unknown, input: unknown): Promise<ActionResult<void>> {
  await requireUser();
  const cible = idAbonnementSchema.nullable().safeParse(id);
  if (!cible.success) return { ok: false, error: "Abonnement introuvable" };
  const result = await validated(abonnementSchema, input, (data) =>
    cible.data ? abonnementService.modifier(cible.data, data) : abonnementService.creer(data)
  );
  if (result.ok) rafraichir();
  return result;
}

export async function supprimerAbonnementAction(id: unknown): Promise<ActionResult<void>> {
  await requireUser();
  const result = await validated(idAbonnementSchema, id, abonnementService.supprimer);
  if (result.ok) rafraichir();
  return result;
}
