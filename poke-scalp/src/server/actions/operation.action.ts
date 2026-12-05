"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import type { AchatDisponible } from "@/lib/fifo";
import { achatsDisponiblesSchema, operationSchema, ouvertureSchema, produitSchema } from "@/schemas/operation.schema";
import { idSchema } from "@/schemas/serie.schema";
import { catalogueService, type ProduitOption } from "../services/catalogue.service";
import { operationService } from "../services/operation.service";
import { requireUser } from "../services/user.service";
import { validated } from "./validated";

// Chaque action vérifie la connexion et valide les données ; la RLS et les triggers
// de la base appliquent ensuite les règles métier (propriétaire, stock, dates...).

// Les pages lisent les données à chaque requête : on vide simplement le cache du routeur.
function rafraichir() {
  revalidatePath("/", "layout");
}

export async function createOperationAction(input: unknown): Promise<ActionResult<string>> {
  await requireUser();
  const result = await validated(operationSchema, input, (values) => operationService.creer(values));
  if (result.ok) rafraichir();
  return result;
}

export async function updateOperationAction(id: unknown, input: unknown): Promise<ActionResult<string>> {
  await requireUser();
  const result = await validated(z.object({ id: idSchema, values: operationSchema }), { id, values: input }, ({ id, values }) =>
    operationService.modifier(id, values)
  );
  if (result.ok) rafraichir();
  return result;
}

export async function deleteOperationAction(id: unknown): Promise<ActionResult> {
  await requireUser();
  const result = await validated(idSchema, id, (id) => operationService.supprimer(id));
  if (result.ok) rafraichir();
  return result;
}

// Ouvre (ou remet en stock, quantité négative) des articles d'un achat Collection.
export async function ouvrirAchatAction(input: unknown): Promise<ActionResult<number>> {
  await requireUser();
  const result = await validated(ouvertureSchema, input, (data) => operationService.ouvrir(data));
  if (result.ok) rafraichir();
  return result;
}

export async function getAchatsDisponiblesAction(input: unknown): Promise<ActionResult<AchatDisponible[]>> {
  await requireUser();
  return validated(achatsDisponiblesSchema, input, (data) => operationService.achatsDisponibles(data));
}

export async function createProduitAction(input: unknown): Promise<ActionResult<ProduitOption>> {
  await requireUser();
  return validated(produitSchema, input, (data) => catalogueService.proposerProduit(data));
}
