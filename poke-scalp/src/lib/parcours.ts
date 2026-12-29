import { annoncerPosition } from "./position";

// Chemin suivi dans l'application, pour que « Retour » ramène toujours à la page d'où l'on vient.
// L'historique du navigateur ne suffit pas : après une modification ou une suppression, l'entrée précédente peut être la
// page qu'on vient de quitter, une autre page de la même liste, ou même un autre site.

// direct : la page précédente du parcours est aussi l'entrée précédente du navigateur. On peut alors revenir pour de
// vrai, ce qui garde la position dans la page.
type Arrivee = "lien" | "navigateur" | "retour" | "chargement";
export type Etape = { url: string; direct: boolean };

const chemin = (url: string) => url.split("?")[0];
const numeroPage = (url: string) => new URLSearchParams(url.split("?")[1]).get("page");
const estFormulaire = (url: string) => /^\/operations\/(nouvelle|[^/]+\/modifier)$/.test(chemin(url));
const MAX = 50;

// Coupe le parcours à la dernière visite de cette page, s'il y en a une.
function couper(etapes: Etape[], url: string, garderDirect: boolean): Etape[] | null {
  const i = etapes.findLastIndex((e) => chemin(e.url) === chemin(url));
  return i < 0 ? null : [...etapes.slice(0, i), { url, direct: garderDirect && etapes[i].direct }];
}

// arrivee : « lien » (on avance), « navigateur » (bouton ou geste précédent/suivant), « retour » (bouton Retour,
// suppression), « chargement » (adresse ouverte directement).
export function avancer(etapes: Etape[], url: string, arrivee: Arrivee): Etape[] {
  const derniere = etapes.at(-1);
  if (!derniere) return [{ url, direct: false }];
  // Même page, autre filtre. Changer de page de liste ajoute une entrée au navigateur, pas les onglets.
  if (chemin(derniere.url) === chemin(url)) {
    const direct = derniere.direct && numeroPage(derniere.url) === numeroPage(url);
    return [...etapes.slice(0, -1), { url, direct }];
  }
  if (arrivee === "chargement") return [...etapes, { url, direct: false }];
  if (arrivee !== "lien") {
    return couper(etapes.slice(0, -1), url, arrivee === "navigateur") ?? [...etapes, { url, direct: false }];
  }
  // Un formulaire quitté ne fait plus partie du parcours : la page suivante prend sa place.
  if (estFormulaire(derniere.url)) {
    const avant = etapes.slice(0, -1);
    return couper(avant, url, false) ?? [...avant, { url, direct: derniere.direct }];
  }
  return [...etapes, { url, direct: true }].slice(-MAX);
}

// Gardé dans l'onglet seulement (pour survivre à un rechargement), et effacé à la déconnexion.
const CLE = "parcours";

function lire(): Etape[] {
  try {
    const valeur: unknown = JSON.parse(sessionStorage.getItem(CLE) ?? "[]");
    return Array.isArray(valeur) ? valeur : [];
  } catch {
    return [];
  }
}

export function noter(url: string, arrivee: Arrivee) {
  try {
    sessionStorage.setItem(CLE, JSON.stringify(avancer(lire(), url, arrivee)));
  } catch {
    // Stockage indisponible : les boutons Retour utilisent leur page par défaut.
  }
}

export function oublierParcours() {
  try {
    sessionStorage.removeItem(CLE);
  } catch {}
}

// Page d'où l'on vient, ou null si la page a été ouverte directement.
export function pagePrecedente(): string | null {
  return lire().at(-2)?.url ?? null;
}

// Prochaine arrivée à compter comme un retour en arrière, et non comme un pas de plus.
let retourAttendu: string | null = null;
export function annoncerRetour(url: string | null) {
  retourAttendu = url;
  annoncerPosition(url !== null);
}
export function consommerRetour(url: string): boolean {
  const attendu = retourAttendu !== null && chemin(retourAttendu) === chemin(url);
  retourAttendu = null;
  return attendu;
}

// Revient à la page d'où l'on vient ; `defaut` si la page a été ouverte directement.
export function revenir(router: { back(): void; replace(href: string): void }, defaut: string) {
  const cible = pagePrecedente() ?? defaut;
  if (lire().at(-1)?.direct) return router.back();
  annoncerRetour(cible);
  router.replace(cible);
}
