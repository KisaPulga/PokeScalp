// Niveaux du joueur, selon son bénéfice total depuis le début (scalp, collection et random ensemble).
// Le logo de chaque niveau est dans public/ranks/<cle>.svg ; couleur = couleur principale du logo.
export type Rank = { cle: string; nom: string; seuil: number; couleur: string };

export const RANKS: readonly Rank[] = [
  { cle: "magicarpe", nom: "Magicarpe", seuil: 10, couleur: "#ff5a45" },
  { cle: "pikachu", nom: "Pikachu", seuil: 25, couleur: "#ffd91f" },
  { cle: "evoli", nom: "Évoli", seuil: 50, couleur: "#d0874a" },
  { cle: "ectoplasma", nom: "Ectoplasma", seuil: 100, couleur: "#9068f5" },
  { cle: "lucario", nom: "Lucario", seuil: 200, couleur: "#3a94f8" },
  { cle: "dracaufeu", nom: "Dracaufeu", seuil: 400, couleur: "#fa8a22" },
  { cle: "mewtwo", nom: "Mewtwo", seuil: 700, couleur: "#f08fd2" },
  { cle: "lugia", nom: "Lugia", seuil: 1000, couleur: "#c5daf5" },
  { cle: "rayquaza", nom: "Rayquaza", seuil: 1500, couleur: "#27c07a" },
  { cle: "dialga", nom: "Dialga", seuil: 2000, couleur: "#5cbcf5" },
  { cle: "giratina", nom: "Giratina", seuil: 3000, couleur: "#e8385f" },
  { cle: "palkia", nom: "Palkia", seuil: 4000, couleur: "#d95cf5" },
  { cle: "arceus", nom: "Arceus", seuil: 5000, couleur: "#ecbd45" },
];

// Niveau atteint (null sous le premier seuil) et prochain niveau (null une fois au dernier).
export function rankDe(benefice: number): { numero: number; actuel: Rank | null; suivant: Rank | null } {
  const numero = RANKS.filter((r) => benefice >= r.seuil).length;
  return { numero, actuel: RANKS[numero - 1] ?? null, suivant: RANKS[numero] ?? null };
}

// Part du seuil déjà atteinte, de 0 à 1 (0 si le bénéfice est négatif).
export function progression(benefice: number, seuil: number): number {
  return Math.min(1, Math.max(0, benefice / seuil));
}
