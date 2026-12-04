import type { Enums } from "@/types/database.types";

export const FLUX_LABEL: Record<Enums<"flux_operation">, string> = {
  scalp: "Scalp",
  collection: "Collection",
};

export const TYPE_LABEL: Record<Enums<"type_operation">, string> = {
  achat: "Achat",
  vente: "Vente",
};
