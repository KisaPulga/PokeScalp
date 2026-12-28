// Prix automatique d'une carte tirée d'un booster (fonctions pures). La base le calcule (vue operation_detail) :
// articles ouverts de la série ÷ cartes de booster de la série. Il change tout seul et ne se modifie pas.
import { formatEuro, pluriel } from "./format";
import type { Views } from "@/types/database.types";

type Ligne = Pick<Views<"operation_detail">, "prix_unitaire" | "prix_booster" | "booster_total" | "booster_cartes">;

// Ce qui a servi au calcul, pour l'expliquer.
export type CalculBooster = { total: number; cartes: number };

export function calculBooster(o: Ligne): CalculBooster | null {
  return o.prix_booster === null ? null : { total: Number(o.booster_total), cartes: o.booster_cartes ?? 0 };
}

// Ce qu'un article a coûté : le prix calculé d'une carte de booster, sinon le prix payé.
export const prixReel = (o: Pick<Ligne, "prix_unitaire" | "prix_booster">): number => Number(o.prix_booster ?? o.prix_unitaire);

export const texteCalcul = ({ total, cartes }: CalculBooster): string =>
  `Prix automatique : ${formatEuro(total)} ouverts ÷ ${pluriel(cartes, "carte")} de booster.`;
