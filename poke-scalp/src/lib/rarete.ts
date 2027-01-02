// Rareté des cartes d'une extension (fonctions pures). TCGplayer la donne en anglais, avec ses propres noms au Japon.
// Du plus courant au plus rare : c'est aussi l'ordre des boutons de l'onglet Set.
const RARETES: readonly [nom: string, ...sources: string[]][] = [
  ["Commune", "Common", "Ultra-Rare Common"],
  ["Commune holo", "Common Holo"],
  ["Peu commune", "Uncommon", "Ultra-Rare Uncommon"],
  ["Rare", "Rare"],
  ["Rare holo", "Holo Rare"],
  ["Rare Prisme", "Prism Rare"],
  ["Rare radieuse", "Radiant Rare", "Kagayaku"],
  ["Magnifique rare", "Amazing Rare"],
  ["Rare TURBO", "Rare BREAK"],
  ["HIGH-TECH rare", "ACE SPEC Rare", "ACE Rare", "Rare Ace"],
  ["NIV.X", "Rare Holo LV.X"],
  ["LÉGENDE", "Rare Holo LEGEND"],
  ["Double rare", "Double Rare"],
  ["Triple rare", "Triple Rare"],
  ["Super rare", "Super Rare", "Super Rare Holo"],
  ["Ultra rare", "Ultra Rare"],
  ["Pikachu rare", "Pikachu Rare"],
  ["Rare Dresseur", "Trainer Rare"],
  ["Rare Personnage", "Character Rare"],
  ["Super rare Personnage", "Character Super Rare"],
  ["Illustration rare", "Illustration Rare", "Art Rare"],
  ["Illustration spéciale rare", "Special Illustration Rare", "Special Art Rare"],
  ["Brillante", "Shining"],
  ["Chromatique rare", "Shiny Rare", "Shiny Holo Rare"],
  ["Chromatique ultra rare", "Shiny Ultra Rare"],
  ["Chromatique secrète", "Shiny Secret Rare"],
  ["Rare secrète", "Secret Rare"],
  ["Arc-en-ciel", "Rainbow Rare"],
  ["Hyper rare", "Hyper Rare"],
  ["Méga attaque rare", "Mega Attack Rare"],
  ["Méga ultra rare", "Mega Ultra Rare"],
  ["Méga hyper rare", "Mega Hyper Rare"],
  ["Rare Noir Blanc", "Black White Rare"],
  ["Futuriste rare", "Futuristic Rare"],
  ["RGB rare", "RGB Rare"],
  ["Collection Classique", "Classic Collection"],
  ["Promo", "Promo"],
];
const NOMS = new Map(RARETES.flatMap(([nom, ...sources]) => sources.map((s) => [s, nom] as const)));
const RANG = new Map(RARETES.map(([nom], i) => [nom, i]));
const SANS = new Set(["", "None", "Unconfirmed"]);

// Nom français. Rareté inconnue d'ici (nouvelle extension) : gardée telle quelle, elle a quand même son bouton.
export function nomRarete(source: string | null | undefined): string | null {
  const s = source?.trim() ?? "";
  return SANS.has(s) ? null : (NOMS.get(s) ?? s);
}

// Cartes sans rareté annoncée, à côté d'autres qui en ont une.
export const SANS_RARETE = "Sans rareté";
export const rareteDe = (carte: { rarete?: string }): string => carte.rarete ?? SANS_RARETE;

// Raretés d'un set, de la plus courante à la plus rare. Une seule (ou aucune) : rien à trier.
export function raretesPresentes(cartes: { rarete?: string }[]): string[] {
  const noms = [...new Set(cartes.map(rareteDe))];
  const rang = (n: string) => (n === SANS_RARETE ? Infinity : (RANG.get(n) ?? RARETES.length));
  return noms.length < 2 ? [] : noms.sort((a, b) => (rang(a) === rang(b) ? a.localeCompare(b, "fr") : rang(a) - rang(b)));
}
