"use server";

import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import type { AchatDisponible } from "@/lib/fifo";
import { PHOTO_AVANT, PHOTO_DOS } from "@/lib/photo";
import { cheminRetour } from "@/lib/url";
import type { Ouverture } from "@/lib/prix-booster";
import { achatsDisponiblesSchema, lienOuvertureSchema, operationSchema, ouvertureSchema, produitSchema, setCompletSchema, sourceSchema, ventesSchema } from "@/schemas/operation.schema";
import { idSchema } from "@/schemas/serie.schema";
import { catalogueService, type ProduitOption, type SourceOption } from "../services/catalogue.service";
import { type NouvellesPhotos, operationService } from "../services/operation.service";
import { requireUser } from "../services/user.service";
import { rafraichir } from "../rafraichir";
import { validated } from "./validated";

// Chaque action vérifie la connexion et valide les données ; la RLS et les triggers
// de la base appliquent ensuite les règles métier (propriétaire, stock, dates...).

// Après l'écriture, redirect() renvoie la page suivante dans la même réponse : un aller-retour de moins que si le
// navigateur la demandait ensuite. cheminRetour() n'accepte qu'une page de l'application.

// Photos de l'utilisateur jointes à l'opération (leur contenu est vérifié par photoPersoService).
function lirePhotos(donnees: unknown): NouvellesPhotos {
  const lire = (nom: string) => {
    const photo = donnees instanceof FormData ? donnees.get(nom) : null;
    return photo instanceof File ? photo : null;
  };
  return { avant: lire(PHOTO_AVANT), dos: lire(PHOTO_DOS) };
}

// retour : page d'où l'on vient ; sinon, la page de la nouvelle opération.
export async function createOperationAction(input: unknown, retour: unknown, photos?: unknown): Promise<ActionResult<string>> {
  const user = await requireUser();
  const result = await validated(operationSchema, input, (values) => operationService.creer(user.id, values, lirePhotos(photos)));
  if (!result.ok) return result;
  rafraichir();
  redirect(cheminRetour(retour) ?? `/operations/${result.data}`, RedirectType.replace);
}

// retour : page d'où l'on vient ; sans elle, le navigateur revient lui-même en arrière.
export async function updateOperationAction(
  id: unknown,
  input: unknown,
  retour: unknown,
  photos?: unknown
): Promise<ActionResult<string>> {
  const user = await requireUser();
  const result = await validated(z.object({ id: idSchema, values: operationSchema }), { id, values: input }, ({ id, values }) =>
    operationService.modifier(user.id, id, values, lirePhotos(photos))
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

// Mes articles ouverts, proposés pour une carte de booster.
export async function getOuverturesAction(): Promise<ActionResult<Ouverture[]>> {
  await requireUser();
  return validated(z.undefined(), undefined, () => operationService.ouvertures());
}

export async function lierOuvertureAction(input: unknown): Promise<ActionResult> {
  await requireUser();
  const result = await validated(lienOuvertureSchema, input, (data) => operationService.lierOuverture(data));
  if (result.ok) rafraichir();
  return result;
}

// Vend plusieurs articles du stock. Renvoie le nombre de ventes enregistrées.
export async function vendreArticlesAction(input: unknown): Promise<ActionResult<number>> {
  await requireUser();
  const result = await validated(ventesSchema, input, (data) => operationService.vendre(data));
  if (result.ok) rafraichir();
  return result;
}

// Ajoute d'un coup les cartes manquantes d'une extension. Renvoie le nombre de cartes ajoutées.
export async function completerSetAction(input: unknown): Promise<ActionResult<number>> {
  await requireUser();
  const result = await validated(setCompletSchema, input, (data) => operationService.completerSet(data));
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

export async function creerSourceAction(input: unknown): Promise<ActionResult<SourceOption>> {
  await requireUser();
  const result = await validated(sourceSchema, input, (data) => catalogueService.creerSource(data));
  if (result.ok) rafraichir();
  return result;
}
