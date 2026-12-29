import { useDeferredValue } from "react";

// Faux au tout premier affichage du composant, vrai juste après : pour dessiner un graphique lourd une fois la page visible.
export function useApresAffichage(): boolean {
  return useDeferredValue(true, false);
}
