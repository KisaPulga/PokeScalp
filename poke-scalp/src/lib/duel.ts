// Duel entre amis (fonctions pures) : cinq statistiques, un point chacune.
import { formatEuro, formatEuroSigne, formatPourcent } from "./format";
import type { Duel, Joueur, StatsPeriode } from "@/schemas/ami.schema";

export type PeriodeDuel = keyof Joueur["periodes"];
export type Gagnant = "moi" | "ami" | null;

type Statistique = {
  nom: string;
  precision?: string;
  // null : rien à comparer (aucune vente).
  valeur: (stats: StatsPeriode, joueur: Joueur) => number | null;
  format: (valeur: number) => string;
  detail?: (stats: StatsPeriode) => string | undefined;
};

const STATISTIQUES: Statistique[] = [
  { nom: "Bénéfice", valeur: (s) => s.benefice, format: formatEuro },
  { nom: "Marge", valeur: (s) => s.marge, format: formatPourcent },
  { nom: "Articles vendus", valeur: (s) => s.vendus, format: String },
  {
    nom: "Meilleure vente",
    valeur: (s) => s.meilleure?.gain ?? null,
    format: formatEuroSigne,
    detail: (s) => s.meilleure?.nom,
  },
  { nom: "Collection", precision: "aujourd'hui", valeur: (_, joueur) => joueur.collection, format: formatEuro },
];

// Le plus grand gagne. Sans valeur, on ne marque jamais, et l'autre seulement si la sienne est positive.
export function gagnant(moi: number | null, ami: number | null): Gagnant {
  if (moi === null || ami === null) return (moi ?? 0) > 0 ? "moi" : (ami ?? 0) > 0 ? "ami" : null;
  return moi === ami ? null : moi > ami ? "moi" : "ami";
}

// Ma part de la barre, en %. Une valeur négative compte pour zéro ; chacun garde un petit bout visible.
export function part(moi: number | null, ami: number | null): number {
  const a = Math.max(0, moi ?? 0);
  const b = Math.max(0, ami ?? 0);
  return a + b === 0 ? 50 : Math.min(96, Math.max(4, (a / (a + b)) * 100));
}

export function calculerDuel({ moi, ami }: Duel, periode: PeriodeDuel) {
  const lignes = STATISTIQUES.map(({ nom, precision, valeur, format, detail }) => {
    const cote = (joueur: Joueur) => {
      const stats = joueur.periodes[periode];
      const v = valeur(stats, joueur);
      return { valeur: v, texte: v === null ? "–" : format(v), detail: detail?.(stats) };
    };
    const [a, b] = [cote(moi), cote(ami)];
    return { nom, precision, moi: a, ami: b, gagnant: gagnant(a.valeur, b.valeur), part: part(a.valeur, b.valeur) };
  });
  const points = (qui: Gagnant) => lignes.filter((l) => l.gagnant === qui).length;
  return { lignes, score: { moi: points("moi"), ami: points("ami") } };
}
