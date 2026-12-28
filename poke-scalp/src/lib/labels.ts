import type { Enums } from "@/types/database.types";

export const FLUX_LABEL: Record<Enums<"flux_operation">, string> = {
  scalp: "Scalp",
  collection: "Collection",
  random: "Random",
};

export const TYPE_LABEL: Record<Enums<"type_operation">, string> = {
  achat: "Achat",
  vente: "Vente",
};

// Type d'article libre : chacun écrit l'article qu'il veut (créé pour lui seul s'il n'existe pas encore).
export const TYPE_AUTRE = "Autre";

// Source d'une carte tirée d'un booster ouvert : pas de prix à saisir, il est calculé (lib/prix-booster.ts).
export const SOURCE_BOOSTER = "Booster ouvert";

// Type des objets Random (flux random) : un seul produit générique, le nom est écrit dans l'opération.
export const TYPE_RANDOM = "Random";

export type FluxAffiche = "tout" | Enums<"flux_operation">;

// Choix du flux (dashboard, accueil, stock, historique). Random : seulement si l'option est activée dans le profil.
export function optionsFlux(randomActif: boolean, tout: string): { value: FluxAffiche; label: string }[] {
  return [
    { value: "tout", label: tout },
    { value: "scalp", label: FLUX_LABEL.scalp },
    { value: "collection", label: FLUX_LABEL.collection },
    ...(randomActif ? [{ value: "random" as const, label: FLUX_LABEL.random }] : []),
  ];
}

// Flux demandé dans l'adresse : Random n'existe que si l'option est activée.
export function fluxAutorise<F extends FluxAffiche>(flux: F, randomActif: boolean): F | "tout" {
  return flux === "random" && !randomActif ? "tout" : flux;
}
