"use server";

import type { ActionResult } from "@/lib/action-result";
import { articleNomSchema, fusionSchema } from "@/schemas/admin.schema";
import { idSchema } from "@/schemas/serie.schema";
import { adminService } from "../services/admin.service";
import { catalogueService } from "../services/catalogue.service";
import { requireUser } from "../services/user.service";
import { rafraichir } from "../rafraichir";
import { validated } from "./validated";

// Actions de la page Admin : connexion vérifiée, données validées, droits admin vérifiés par le service et la base.

async function executer<T>(result: Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const r = await result;
  if (r.ok) {
    catalogueService.oublierReferences();
    rafraichir();
  }
  return r;
}

export async function validerArticleAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  return executer(validated(articleNomSchema, input, ({ id, nom }) => adminService.valider(id, nom)));
}

export async function renommerArticleAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  return executer(validated(articleNomSchema, input, ({ id, nom }) => adminService.renommer(id, nom)));
}

export async function fusionnerArticleAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  return executer(validated(fusionSchema, input, (v) => adminService.fusionner(v.id_source, v.id_cible)));
}

export async function supprimerArticleAction(id: unknown): Promise<ActionResult> {
  await requireUser();
  return executer(validated(idSchema, id, (id) => adminService.supprimer(id)));
}
