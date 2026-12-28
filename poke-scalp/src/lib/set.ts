// Onglet « Set » d'une extension : toutes ses cartes, et celles que l'utilisateur a en stock (fonctions pures).
import type { PhotoCatalogue } from "./photo";
import type { LotStock } from "./stock";

export type CarteDuSet<L extends LotCarte = LotCarte> = PhotoCatalogue & {
  // Articles en stock (Scalp + Collection) ; 0 = carte manquante.
  quantite: number;
  // Achats d'où viennent ces articles.
  lots: L[];
};

type LotCarte = Pick<LotStock, "nom_libre" | "image_catalogue" | "quantite_restante">;
// Ce qui suffit à reconnaître une carte.
type CarteSaisie = Pick<LotStock, "nom_libre" | "image_catalogue">;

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
function correspond(lot: CarteSaisie, carte: PhotoCatalogue): boolean {
  if (lot.image_catalogue) {
    const image = sansLangue(lot.image_catalogue);
    return image === sansLangue(carte.url) || (carte.secours !== undefined && image === carte.secours);
  }
  if (!lot.nom_libre || !carte.numero) return false;
  return normaliser(lot.nom_libre).includes(normaliser(carte.nom)) && mots(lot.nom_libre).has(numeroCourt(carte.numero));
}

// Carte du catalogue saisie par l'utilisateur. Sans photo ni numéro : seulement si une seule carte porte ce nom.
export function trouverCarte(lot: CarteSaisie, cartes: PhotoCatalogue[]): PhotoCatalogue | null {
  const trouvee = cartes.find((c) => correspond(lot, c));
  if (trouvee || lot.image_catalogue || !lot.nom_libre) return trouvee ?? null;
  const nom = [...mots(lot.nom_libre)].join(" ");
  const memeNom = cartes.filter((c) => [...mots(c.nom)].join(" ") === nom);
  return memeNom.length === 1 ? memeNom[0] : null;
}

// Chaque lot de carte en stock est compté pour une seule carte (la première qui correspond).
export function etatDuSet<L extends LotCarte>(
  cartes: PhotoCatalogue[],
  lots: L[]
): { cartes: CarteDuSet<L>[]; possedees: number } {
  const parCarte = new Map<string, L[]>();
  for (const lot of lots) {
    if (lot.nom_libre === null || lot.quantite_restante <= 0) continue;
    const carte = cartes.find((c) => correspond(lot, c));
    if (carte) parCarte.set(carte.id, [...(parCarte.get(carte.id) ?? []), lot]);
  }
  const resultat = cartes.map((c) => {
    const siens = parCarte.get(c.id) ?? [];
    return { ...c, lots: siens, quantite: siens.reduce((total, l) => total + l.quantite_restante, 0) };
  });
  return { cartes: resultat, possedees: resultat.filter((c) => c.quantite > 0).length };
}

// Achat qui ne contient que cette carte, ajoutée à 0 € pour le Set (« + » ou « J'ai tout le set ») et jamais modifiée :
// il peut être supprimé d'un geste, sans toucher aux dépenses ni perdre une photo.
export function estAjoutSimple(lot: LotStock): boolean {
  return (
    (lot.prix_unitaire === 0 || lot.booster !== null) &&
    !lot.afficher &&
    lot.quantite_restante === 1 &&
    lot.quantite_vendue === 0 &&
    lot.id_gradation === null &&
    lot.image_dos === null &&
    lot.image_url === lot.image_catalogue
  );
}
