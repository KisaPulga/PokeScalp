// Prix du marché d'un article en stock (fonctions pures).
import { arrondi } from "./fifo";
import type { LigneStock, LotStock } from "./stock";

export type Cote = {
  // Prix retenu : l'annonce française la moins chère (article français), sinon la tendance toutes langues.
  prix: number | null;
  prix_fr: number | null;
  prix_fr_date: string | null;
  tendance: number | null;
  tendance_date: string | null;
  ebay_fr: number | null;
  ebay_fr_date: string | null;
  ebay_fr_ventes: number | null;
  // Carte gradée : valeur estimée à la main par l'utilisateur.
  estimation: number | null;
  estimation_date: string | null;
};

// Prix d'un article : l'estimation de l'utilisateur pour une carte gradée, sinon le prix du marché.
export const prixDe = (cote: Cote | null): number | null => cote?.estimation ?? cote?.prix ?? null;

export const dateDuPrix = (cote: Cote): string | null =>
  cote.estimation !== null ? cote.estimation_date : cote.prix_fr !== null ? cote.prix_fr_date : cote.tendance_date;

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

// Vert au-dessus du prix d'achat, rouge en dessous, neutre à égalité.
export function couleurCote(marche: number, achat: number): string {
  if (marche > achat) return "text-success";
  return marche < achat ? "text-loss" : "text-muted-foreground";
}

// Un point de la courbe de la collection.
export type PointValeur = { jour: string; valeur: number; achat: number; avec_prix: boolean };
