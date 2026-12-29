"use server";

import type { ActionResult } from "@/lib/action-result";
import { idUtilisateurSchema } from "@/schemas/ami.schema";
import { rafraichir } from "../rafraichir";
import { amiService } from "../services/ami.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

// La liste est relue même après un refus : l'autre personne a pu répondre ou annuler entre-temps.
async function executer<R>(id: unknown, fn: (idUser: string) => Promise<R>): Promise<ActionResult<R>> {
  await requireUser();
  const result = await validated(idUtilisateurSchema, id, fn);
  rafraichir();
  return result;
}

export async function demanderAmiAction(id: unknown): Promise<ActionResult<boolean>> {
  return executer(id, amiService.demander);
}

export async function accepterAmiAction(id: unknown): Promise<ActionResult<void>> {
  return executer(id, amiService.accepter);
}

export async function retirerAmiAction(id: unknown): Promise<ActionResult<void>> {
  return executer(id, amiService.retirer);
}
