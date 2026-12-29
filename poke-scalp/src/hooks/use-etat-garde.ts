import { useEffect, useState } from "react";
import { retourEnCours } from "@/lib/position";

// Filtres d'une page, retrouvés en revenant d'un ajout ou d'une modification : sans eux, la page rouvrirait au même
// endroit mais sur d'autres articles. Une visite normale repart des filtres de départ.
const memoire = new Map<string, unknown>();

export function useEtatGarde<T>(cle: string, initial: T) {
  const [valeur, setValeur] = useState<T>(() => (retourEnCours() && memoire.has(cle) ? (memoire.get(cle) as T) : initial));
  useEffect(() => {
    memoire.set(cle, valeur);
  }, [cle, valeur]);
  return [valeur, setValeur] as const;
}
