// Types d'article à deux niveaux : un type principal (Scellé, Booster, Carte, Autre)
// et, pour certains, une précision facultative (ex. ETB pour un scellé).
import { TYPE_RANDOM } from "./labels";
import type { Tables } from "@/types/database.types";

type TypeItem = Pick<Tables<"type_item">, "id_type_item" | "id_parent">;

// Types proposés pour un article Pokémon (Random est choisi d'office avec le flux Random).
export function typesPrincipaux<T extends TypeItem & { libelle: string }>(types: T[]): T[] {
  return types.filter((t) => !t.id_parent && t.libelle !== TYPE_RANDOM);
}

export function precisionsDe<T extends TypeItem>(types: T[], idPrincipal: string): T[] {
  return types.filter((t) => t.id_parent === idPrincipal);
}

// Type d'un produit -> { principal, precision } ("" quand il n'y a pas de précision).
export function decomposerType(types: TypeItem[], idType: string): { principal: string; precision: string } {
  const type = types.find((t) => t.id_type_item === idType);
  if (!type) return { principal: "", precision: "" };
  return type.id_parent ? { principal: type.id_parent, precision: type.id_type_item } : { principal: idType, precision: "" };
}

// Un produit correspond au choix si son type est la précision choisie,
// ou, sans précision, le type principal ou n'importe laquelle de ses précisions.
export function produitCorrespond(types: TypeItem[], idTypeProduit: string, principal: string, precision: string): boolean {
  if (precision) return idTypeProduit === precision;
  const { principal: p } = decomposerType(types, idTypeProduit);
  return p !== "" && p === principal;
}
