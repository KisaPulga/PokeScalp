"use server";

import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import type { AchatDisponible } from "@/lib/fifo";
import { cheminRetour } from "@/lib/url";
import { achatsDisponiblesSchema, operationSchema, ouvertureSchema, produitSchema } from "@/schemas/operation.schema";
import { idSchema } from "@/schemas/serie.schema";
import { catalogueService, type ProduitOption } from "../services/catalogue.service";
import { operationService } from "../services/operation.service";
import { requireUser } from "../services/user.service";
import { rafraichir } from "../rafraichir";
import { validated } from "./validated";

// Chaque action vérifie la connexion et valide les données ; la RLS et les triggers
// de la base appliquent ensuite les règles métier (propriétaire, stock, dates...).

// Après l'écriture, redirect() renvoie la page suivante dans la même réponse : un aller-retour de moins que si le
// navigateur la demandait ensuite. cheminRetour() n'accepte qu'une page de l'application.

// retour : page d'où l'on vient ; sinon, la page de la nouvelle opération.
export async function createOperationAction(input: unknown, retour: unknown): Promise<ActionResult<string>> {
  await requireUser();
  const result = await validated(operationSchema, input, (values) => operationService.creer(values));
  if (!result.ok) return result;
  rafraichir();
  redirect(cheminRetour(retour) ?? `/operations/${result.data}`, RedirectType.replace);
}

// retour : page d'où l'on vient ; sans elle, le navigateur revient lui-même en arrière.
export async function updateOperationAction(id: unknown, input: unknown, retour: unknown): Promise<ActionResult<string>> {
  await requireUser();
  const result = await validated(z.object({ id: idSchema, values: operationSchema }), { id, values: input }, ({ id, values }) =>
    operationService.modifier(id, values)
  );
  if (!result.ok) return result;
  rafraichir();
  const page = cheminRetour(retour);
  if (page) redirect(page, RedirectType.replace);
  return result;
}

// retour : page à afficher ensuite ; sans elle, on reste sur la page (ex. fenêtre du stock).
export async function deleteOperationAction(id: unknown, retour?: unknown): Promise<ActionResult> {
  await requireUser();
  const result = await validated(idSchema, id, (id) => operationService.supprimer(id));
  if (!result.ok) return result;
  rafraichir();
  const page = cheminRetour(retour);
  if (page) redirect(page, RedirectType.replace);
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
  const result = await validated(produitSchema, input, (data) => catalogueService.proposerProduit(data));
  // Le nouveau produit doit être proposé à la prochaine ouverture du formulaire.
  if (result.ok) rafraichir();
  return result;
}
