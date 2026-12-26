// Langue d'un article (scellé, booster, carte) : fonctions pures.
import type { Enums } from "@/types/database.types";

export type Langue = Enums<"langue_article">;

export const LANGUES = ["fr", "en", "ja"] as const satisfies readonly Langue[];

export const LANGUE_LABEL: Record<Langue, string> = { fr: "Français", en: "Anglais", ja: "Japonais" };

// Le français et l'anglais partagent les mêmes extensions ; le Japon a les siennes.
export function memesExtensions(a: Langue, b: Langue): boolean {
  return (a === "ja") === (b === "ja");
}

export function seriesDeLangue<S extends { japonaise: boolean }>(series: S[], langue: Langue): S[] {
  return series.filter((s) => s.japonaise === (langue === "ja"));
}

// Langue imposée par l'extension choisie : une extension japonaise est toujours en japonais, les autres jamais.
export function langueDeSerie(serie: { japonaise: boolean } | null | undefined, langue: Langue): Langue {
  if (!serie) return langue;
  if (serie.japonaise) return "ja";
  return langue === "ja" ? "fr" : langue;
}
