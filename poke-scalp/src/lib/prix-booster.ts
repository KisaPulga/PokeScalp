// Prix automatique d'une carte tirée d'un booster (fonctions pures). La base le calcule (vue operation_detail) :
// articles ouverts ÷ cartes de booster, par série. Il change tout seul, ne se modifie pas, et reste indicatif : il ne
// compte ni dans les dépenses, ni dans le prix d'achat de la collection.
import { formatEuro, pluriel } from "./format";
import { SOURCE_BOOSTER } from "./labels";
import type { Views } from "@/types/database.types";

type Detail = Views<"operation_detail">;
type Ligne = Pick<Detail, "prix_unitaire" | "prix_booster" | "booster_total" | "booster_cartes">;

// Prix calculé à l'unité, et ce qui a servi au calcul.
export type CalculBooster = { prix: number; total: number; cartes: number };

export function calculBooster(o: Ligne): CalculBooster | null {
  return o.prix_booster === null
    ? null
    : { prix: Number(o.prix_booster), total: Number(o.booster_total), cartes: o.booster_cartes ?? 0 };
}

// Carte « Ouverte d'un booster » sans prix saisi : son prix est calculé, ou à 0 € tant qu'il manque quelque chose.
export const estTiree = (
  o: Pick<Detail, "type_operation" | "flux" | "type_libelle" | "source_libelle" | "prix_unitaire" | "prix_gradation">
): boolean =>
  o.type_operation === "achat" &&
  o.flux === "collection" &&
  o.type_libelle === "Carte" &&
  o.source_libelle === SOURCE_BOOSTER &&
  Number(o.prix_unitaire) === Number(o.prix_gradation ?? 0);

// Ce qu'un article a coûté : le prix calculé d'une carte de booster, sinon le prix payé.
export const prixReel = (o: Pick<Ligne, "prix_unitaire" | "prix_booster">): number => Number(o.prix_booster ?? o.prix_unitaire);

export const texteCalcul = ({ total, cartes }: CalculBooster): string =>
  `Prix automatique : ${formatEuro(total)} ouverts ÷ ${pluriel(cartes, "carte")} de booster.`;

// Article ouvert proposé comme provenance d'une carte.
export type Ouverture = { id_operation: string; nom: string; id_serie: string | null; date_operation: string };

// Ce que la fiche d'une carte de booster doit dire ou demander.
//   serie : pas de série, on ne peut rien calculer ; choix : rien d'ouvert dans sa série, on propose un article ouvert ;
//   cartes : pas assez de cartes notées pour un prix tout seul, on propose aussi un article ; rien : prix calculé, rien à demander.
export function etapeBooster(
  carte: { id_serie: string | null; id_ouverture: string | null; calcul: CalculBooster | null },
  ouvertures: Ouverture[]
): "serie" | "choix" | "cartes" | "rien" {
  // Article choisi : toujours affiché, pour pouvoir en changer.
  if (carte.id_ouverture !== null) return "choix";
  if (carte.id_serie === null) return "serie";
  if (!ouvertures.some((o) => o.id_serie === carte.id_serie)) return "choix";
  return carte.calcul === null ? "cartes" : "rien";
}
