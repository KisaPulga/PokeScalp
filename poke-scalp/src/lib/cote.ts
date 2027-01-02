// Prix du marché d'un article en stock (fonctions pures).
import { arrondi } from "./fifo";
import { type LigneStock, type LotStock, coutUnitaire } from "./stock";

export type Cote = {
  // Prix retenu par la base : l'annonce française la moins chère (article français), sinon la tendance toutes langues.
  prix: number | null;
  prix_fr: number | null;
  prix_fr_date: string | null;
  tendance: number | null;
  tendance_date: string | null;
  ebay_fr: number | null;
  ebay_fr_date: string | null;
  ebay_fr_ventes: number | null;
  // Carte gradée, ou article sans prix en ligne : valeur estimée à la main par l'utilisateur.
  estimation: number | null;
  estimation_date: string | null;
};

// Prix d'un article : l'estimation de l'utilisateur (carte gradée ou article sans prix en ligne), sinon le prix du marché.
export const prixDe = (cote: Cote | null): number | null => cote?.estimation ?? cote?.prix ?? null;

export const dateDuPrix = (cote: Cote): string | null =>
  cote.estimation !== null ? cote.estimation_date : retientFr(cote) ? cote.prix_fr_date : cote.tendance_date;

// Le prix retenu est celui de l'annonce française, et non la tendance.
export const retientFr = (cote: Cote): boolean => cote.prix_fr !== null && cote.prix === cote.prix_fr;

// Article français dont le prix est la tendance toutes langues : il est annoncé comme tel (« ≈ »).
export const estTendance = (lots: Pick<LotStock, "cote" | "langue">[]): boolean =>
  lots.some(({ cote, langue }) => langue === "fr" && cote !== null && cote.estimation === null && cote.prix !== null && !retientFr(cote));

// Valeur au prix du marché de tous les articles d'une ligne, à comparer à sa valeur d'achat.
// null : au moins un achat de la ligne n'a pas de prix (la comparaison serait fausse).
export function valeurMarche(ligne: Pick<LigneStock, "lots">): number | null {
  let total = 0;
  for (const lot of ligne.lots) {
    const prix = prixDe(lot.cote);
    if (prix === null) return null;
    total += prix * lot.quantite_restante;
  }
  return arrondi(total);
}

// Cote affichée dans le détail d'une ligne : ses achats concernent le même article.
export function coteDeLigne(ligne: Pick<LigneStock, "lots">): Cote | null {
  return ligne.lots.find((lot: LotStock) => lot.cote !== null)?.cote ?? null;
}

// Prix à l'unité d'une carte du set, et ce qu'on l'a payée en moyenne : seulement ses achats qui ont un prix.
// Une carte gradée ne vaut pas le prix d'une carte normale : son prix ne sert que s'il n'y en a pas d'autre.
export function prixCarteDuSet(lots: LotCote[]): { marche: number; achat: number; mitige: boolean } | null {
  const avecPrix = lots.filter((l) => l.quantite_restante > 0 && prixDe(l.cote) !== null);
  const normales = avecPrix.filter((l) => l.id_gradation === null);
  const retenus = normales.length > 0 ? normales : avecPrix;
  const quantite = retenus.reduce((n, l) => n + l.quantite_restante, 0);
  if (quantite === 0) return null;
  const moyenne = (prix: (l: LotCote) => number) =>
    arrondi(retenus.reduce((total, l) => total + prix(l) * l.quantite_restante, 0) / quantite);
  return { marche: moyenne((l) => prixDe(l.cote)!), achat: moyenne(coutUnitaire), mitige: estMitige(retenus) };
}
type LotCote = Pick<LotStock, "cote" | "id_gradation" | "prix_unitaire" | "booster" | "quantite_restante">;

// Plusieurs achats de prix différents, et un prix du marché entre les deux : on gagne sur l'un et on perd sur l'autre.
// prix : celui à comparer (par défaut, le prix de chaque achat).
export function estMitige(lots: Pick<LotCote, "cote" | "prix_unitaire" | "booster" | "quantite_restante">[], prix?: number): boolean {
  const ecarts = lots.flatMap((l) => {
    const marche = prix ?? prixDe(l.cote);
    return l.quantite_restante > 0 && marche !== null ? [marche - coutUnitaire(l)] : [];
  });
  return ecarts.some((e) => e > 0) && ecarts.some((e) => e < 0);
}

// Vert au-dessus du prix d'achat, rouge en dessous, neutre à égalité ; orange si ça dépend de l'achat (estMitige).
export function couleurCote(marche: number, achat: number, mitige = false): string {
  if (mitige) return "text-mitige";
  if (marche > achat) return "text-success";
  return marche < achat ? "text-loss" : "text-muted-foreground";
}

// Un point de la courbe de la collection. ouvert : ce qu'ont coûté les articles ouverts dont viennent les cartes de
// booster, à part du prix d'achat ; le gain réel en tient compte.
export type PointValeur = { jour: string; valeur: number; achat: number; ouvert: number; avec_prix: boolean };

// Ce que la collection a coûté : achats encore là, et articles ouverts dont viennent les cartes de booster.
export const coutTotal = (p: Pick<PointValeur, "achat" | "ouvert">): number => arrondi(p.achat + p.ouvert);
