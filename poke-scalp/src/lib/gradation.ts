// Cartes gradées : note sur 10 (par demi-point) et Gold / Black Label (fonctions pures).
import type { Enums } from "@/types/database.types";

export type LabelGradation = Enums<"label_gradation">;

// 1, 1.5, 2 ... 10, de la meilleure à la moins bonne (choix le plus courant en haut).
export const NOTES_GRADATION: number[] = Array.from({ length: 19 }, (_, i) => 10 - i * 0.5);

export const LABELS_GRADATION: { value: LabelGradation; label: string }[] = [
  { value: "gold", label: "Gold Label" },
  { value: "black", label: "Black Label" },
];

export function estNoteValide(note: number): boolean {
  return note >= 1 && note <= 10 && Number.isInteger(note * 2);
}

// 9.5 -> "9,5" ; 10 -> "10".
export function formatNote(note: number): string {
  return String(note).replace(".", ",");
}

// "PSA 10", "CCC 9,5 · Gold Label" ; null pour une carte loose.
export function libelleGradation(o: {
  gradation_libelle: string | null;
  note_gradation: number | null;
  label_gradation: LabelGradation | null;
}): string | null {
  if (!o.gradation_libelle) return null;
  const note = o.note_gradation !== null ? ` ${formatNote(Number(o.note_gradation))}` : "";
  const label = LABELS_GRADATION.find((l) => l.value === o.label_gradation)?.label;
  return [`${o.gradation_libelle}${note}`, label].filter(Boolean).join(" · ");
}
