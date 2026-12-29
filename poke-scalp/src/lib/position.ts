// Position dans la page : après un rechargement, ou en revenant d'un ajout ou d'une modification, la page se rouvre
// là où on l'avait laissée. Gardée dans l'onglet seulement, et effacée à la déconnexion.
const CLE = "positions";
const MAX = 50;

export const adresse = () => window.location.pathname + window.location.search;

function lire(): [string, number][] {
  try {
    const valeur: unknown = JSON.parse(sessionStorage.getItem(CLE) ?? "[]");
    return Array.isArray(valeur) ? valeur : [];
  } catch {
    return [];
  }
}

export function noterPosition(url: string, y: number) {
  try {
    sessionStorage.setItem(CLE, JSON.stringify([...lire().filter(([u]) => u !== url), [url, y]].slice(-MAX)));
  } catch {
    // Stockage indisponible : la page se rouvre en haut.
  }
}

export const positionNotee = (url: string): number => lire().find(([u]) => u === url)?.[1] ?? 0;

export function oublierPositions() {
  try {
    sessionStorage.removeItem(CLE);
  } catch {}
}

// Vrai entre l'enregistrement d'un formulaire (ou le bouton Retour) et la fin du retour à la page d'avant.
// Seulement dans le navigateur : toujours faux sur le serveur et au premier affichage.
let retour = false;
export const annoncerPosition = (attendu: boolean) => {
  retour = attendu;
};
export const retourEnCours = () => retour;
