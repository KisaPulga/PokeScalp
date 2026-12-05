// Onglet « Set » d'une extension : toutes ses cartes, et celles que l'utilisateur a en stock (fonctions pures).
import type { PhotoCatalogue } from "./photo";
import type { LotStock } from "./stock";

export type CarteDuSet = PhotoCatalogue & {
  // Articles en stock (Scalp + Collection) ; 0 = carte manquante.
  quantite: number;
};

type LotCarte = Pick<LotStock, "nom_libre" | "image_catalogue" | "quantite_restante">;

function normaliser(texte: string): string {
  return texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

// Numéro sans zéros devant ni total (« 001 » -> « 1 », « 1/30 » -> « 1 »).
function numeroCourt(numero: string): string {
  return numero.split("/")[0].replace(/^0+(?=\d)/, "").toLowerCase();
}

// Une même carte TCGdex existe en image française ou anglaise (…/fr/me/me01/001/… ou …/en/…).
function sansLangue(url: string): string {
  return url.replace(/^https:\/\/assets\.tcgdex\.net\/[a-z-]+\//, "tcgdex:");
}

// Mots et nombres d'un nom saisi, les nombres sans zéros devant (« Dracaufeu ex 199/165 » -> dracaufeu, ex, 199, 165).
function mots(texte: string): Set<string> {
  return new Set(normaliser(texte).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((m) => m.replace(/^0+(?=\d)/, "")));
}

// Un lot correspond à une carte : même photo du catalogue (exact, ou sa photo de secours TCGplayer), sinon son nom contient
// le nom de la carte et son numéro (ex. « Dracaufeu ex 199/165 » pour Dracaufeu ex n° 199).
function correspond(lot: LotCarte, carte: PhotoCatalogue): boolean {
  if (lot.image_catalogue) {
    const image = sansLangue(lot.image_catalogue);
    return image === sansLangue(carte.url) || (carte.secours !== undefined && image === carte.secours);
  }
  if (!lot.nom_libre || !carte.numero) return false;
  return normaliser(lot.nom_libre).includes(normaliser(carte.nom)) && mots(lot.nom_libre).has(numeroCourt(carte.numero));
}

// Chaque lot de carte en stock est compté pour une seule carte (la première qui correspond).
export function etatDuSet(cartes: PhotoCatalogue[], lots: LotCarte[]): { cartes: CarteDuSet[]; possedees: number } {
  const quantites = new Map<string, number>();
  for (const lot of lots) {
    if (lot.nom_libre === null || lot.quantite_restante <= 0) continue;
    const carte = cartes.find((c) => correspond(lot, c));
    if (carte) quantites.set(carte.id, (quantites.get(carte.id) ?? 0) + lot.quantite_restante);
  }
  const resultat = cartes.map((c) => ({ ...c, quantite: quantites.get(c.id) ?? 0 }));
  return { cartes: resultat, possedees: resultat.filter((c) => c.quantite > 0).length };
}
