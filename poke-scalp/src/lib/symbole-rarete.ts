// Symbole de chaque rareté, comme il est imprimé sur les cartes : des formes, et parfois quelques lettres.
// noir : plein, bordé de clair pour rester visible sur fond sombre. vide : seulement le contour.
export type Couleur = "noir" | "blanc" | "or" | "rose" | "vert" | "violet" | "arc" | "rouge" | "bleu";
export type Forme = { forme: "rond" | "losange" | "etoile" | "eclat" | "pikachu"; couleur: Couleur; vide?: true };
export type Symbole = { formes: Forme[]; lettres?: string };

const etoiles = (nombre: number, couleur: Couleur, vide?: true): Forme[] =>
  Array.from({ length: nombre }, () => ({ forme: "etoile", couleur, ...(vide ? { vide } : {}) }));
const seul = (forme: Forme["forme"], couleur: Couleur): Forme[] => [{ forme, couleur }];

const SYMBOLES: Record<string, Symbole> = {
  Commune: { formes: seul("rond", "noir") },
  "Commune holo": { formes: seul("rond", "noir"), lettres: "H" },
  "Peu commune": { formes: seul("losange", "noir") },
  Rare: { formes: etoiles(1, "noir") },
  "Rare holo": { formes: etoiles(1, "noir"), lettres: "H" },
  "Rare Prisme": { formes: [...seul("losange", "blanc"), ...etoiles(1, "blanc")] },
  "Rare radieuse": { formes: etoiles(1, "blanc") },
  "Magnifique rare": { formes: etoiles(1, "arc") },
  "Rare TURBO": { formes: [], lettres: "TURBO" },
  "HIGH-TECH rare": { formes: etoiles(1, "rose") },
  "NIV.X": { formes: [], lettres: "NIV.X" },
  LÉGENDE: { formes: [], lettres: "LÉGENDE" },
  "Double rare": { formes: etoiles(2, "noir") },
  "Triple rare": { formes: etoiles(3, "noir") },
  // Raretés japonaises : ce sont ces lettres qui sont imprimées sur la carte.
  "Super rare": { formes: [], lettres: "SR" },
  "Rare Dresseur": { formes: [], lettres: "TR" },
  "Rare Personnage": { formes: [], lettres: "CHR" },
  "Super rare Personnage": { formes: [], lettres: "CSR" },
  "Ultra rare": { formes: etoiles(2, "blanc") },
  "Pikachu rare": { formes: seul("pikachu", "or") },
  "Illustration rare": { formes: etoiles(1, "or") },
  "Illustration spéciale rare": { formes: etoiles(2, "or") },
  Brillante: { formes: etoiles(1, "blanc", true) },
  "Chromatique rare": { formes: etoiles(1, "or", true) },
  "Chromatique ultra rare": { formes: etoiles(2, "or", true) },
  "Chromatique secrète": { formes: etoiles(3, "or", true) },
  "Rare secrète": { formes: etoiles(1, "or"), lettres: "S" },
  "Arc-en-ciel": { formes: etoiles(2, "arc") },
  "Hyper rare": { formes: etoiles(3, "or") },
  "Méga attaque rare": { formes: [...etoiles(1, "rose"), ...etoiles(1, "vert")] },
  "Méga ultra rare": { formes: seul("eclat", "or"), lettres: "U" },
  "Méga hyper rare": { formes: seul("eclat", "or") },
  "Rare Noir Blanc": { formes: [...etoiles(1, "blanc"), ...etoiles(1, "blanc", true)] },
  "Futuriste rare": { formes: etoiles(1, "violet") },
  "RGB rare": { formes: [...seul("rond", "rouge"), ...seul("rond", "vert"), ...seul("rond", "bleu")] },
  // Cartes sans symbole imprimé, ou marquées en lettres.
  "Collection Classique": { formes: [], lettres: "Classique" },
  Promo: { formes: etoiles(1, "noir"), lettres: "PROMO" },
  "Sans rareté": { formes: [], lettres: "—" },
};

// Rareté encore inconnue de l'app : son nom tel quel.
export const symboleDe = (rarete: string): Symbole => SYMBOLES[rarete] ?? { formes: [], lettres: rarete };
