import type { Enums } from "@/types/database.types";

export const FLUX_LABEL: Record<Enums<"flux_operation">, string> = {
  scalp: "Scalp",
  collection: "Collection",
};

export const TYPE_LABEL: Record<Enums<"type_operation">, string> = {
  achat: "Achat",
  vente: "Vente",
};

// Type d'article libre : chacun écrit l'article qu'il veut (créé pour lui seul s'il n'existe pas encore).
export const TYPE_AUTRE = "Autre";

// Source d'une carte tirée d'un booster ouvert : pas de prix d'achat (coût 0).
export const SOURCE_BOOSTER = "Booster ouvert";

// Choix du flux sur le dashboard et l'accueil.
export const FLUX_OPTIONS = [
  { value: "tout", label: "Total" },
  { value: "scalp", label: "Scalp" },
  { value: "collection", label: "Collection" },
] as const;

export type FluxAffiche = (typeof FLUX_OPTIONS)[number]["value"];
