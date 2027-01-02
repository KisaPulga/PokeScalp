// Date du dernier ajout fait depuis un set : proposée au suivant, pour ajouter plusieurs cartes d'affilée.
// Gardée tant que l'app reste ouverte. La date du jour n'est pas retenue : demain, le formulaire repart de demain.
import { aujourdhui } from "./format";

const CLE = "pokescalp:derniere-date";

export function derniereDate(): string | null {
  try {
    const date = sessionStorage.getItem(CLE);
    return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  } catch {
    return null;
  }
}

export function retenirDate(date: string) {
  try {
    if (date === aujourdhui()) sessionStorage.removeItem(CLE);
    else sessionStorage.setItem(CLE, date);
  } catch {
    // Stockage refusé par le navigateur : chaque ajout repart de la date du jour.
  }
}
