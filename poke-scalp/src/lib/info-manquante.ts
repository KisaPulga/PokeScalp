// Info à compléter pour que le prix d'un article puisse être cherché (fonctions pures).
import { prixDe } from "./cote";
import type { PhotoCatalogue } from "./photo";
import { trouverCarte } from "./set";
import type { LotStock } from "./stock";

export type InfoManquante = "serie" | "carte";
// Achat (id) -> ce qu'il lui manque.
export type InfosManquantes = Record<string, InfoManquante>;

type LotAVerifier = Pick<
  LotStock,
  "quantite_restante" | "cote" | "type_libelle" | "langue" | "id_gradation" | "id_serie" | "nom_libre" | "image_catalogue"
>;

export const TEXTE_INFO: Record<InfoManquante, string> = {
  serie: "il manque la série. Modifie l'achat pour la choisir.",
  carte: "carte non reconnue. Modifie l'achat : choisis sa photo du catalogue, ou ajoute son numéro au nom.",
};

// Seulement les articles dont le prix est cherché automatiquement : pas les cartes gradées (valeur saisie à la main),
// ni les scellés étrangers, ni Autre et Random. Un article complet qui attend son prix n'est pas concerné.
const estCherche = (lot: LotAVerifier) =>
  lot.quantite_restante > 0 &&
  prixDe(lot.cote) === null &&
  (lot.type_libelle === "Carte"
    ? lot.id_gradation === null
    : ["Scellé", "Booster"].includes(lot.type_libelle) && lot.langue === "fr");

export const sansSerie = (lot: LotAVerifier) => estCherche(lot) && lot.id_serie === null;

// Carte écrite à la main : à comparer au catalogue de sa série. Choisie dans le catalogue, elle est déjà reconnue.
export const aReconnaitre = (lot: LotAVerifier) =>
  estCherche(lot) && lot.type_libelle === "Carte" && lot.id_serie !== null && lot.image_catalogue === null;

// Même reconnaissance que le relevé des prix. Catalogue vide (indisponible) : on ne dit rien.
export const nonReconnue = (lot: LotAVerifier, cartes: PhotoCatalogue[]) => cartes.length > 0 && trouverCarte(lot, cartes) === null;

export function infoDeLigne(lots: Pick<LotStock, "id_operation">[], infos: InfosManquantes): InfoManquante | null {
  return lots.map((l) => infos[l.id_operation]).find(Boolean) ?? null;
}
