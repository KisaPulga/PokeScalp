// Prix visé d'un article en stock, comparé à son prix du marché (fonctions pures).
import { prixCarteDuSet } from "./cote";
import { type LigneStock, type LotStock, grouperStock } from "./stock";

// marche : prix du marché à l'unité (null : pas de prix). atteint : le marché est au prix visé, ou au-dessus.
export type PrixVise = { vise: number | null; marche: number | null; atteint: boolean };

// Le prix visé est enregistré sur chaque achat ; un achat ajouté ensuite suit celui des autres.
export function prixVise(ligne: Pick<LigneStock, "lots">): PrixVise {
  const vises = ligne.lots.flatMap((l) => (l.prix_vise === null ? [] : [l.prix_vise]));
  const vise = vises.length > 0 ? Math.max(...vises) : null;
  const marche = prixCarteDuSet(ligne.lots)?.marche ?? null;
  return { vise, marche, atteint: vise !== null && marche !== null && marche >= vise };
}

// Articles en stock qui ont un prix visé, y compris les cartes gardées seulement dans le Set.
export function lignesVisees(lots: LotStock[]): LigneStock[] {
  return grouperStock(lots.map((l) => ({ ...l, afficher: true }))).lignes.filter((l) => prixVise(l).vise !== null);
}

export const lignesAtteintes = (lots: LotStock[]): LigneStock[] => lignesVisees(lots).filter((l) => prixVise(l).atteint);

// Prix atteints en premier, sans changer l'ordre du reste.
export function atteintsDAbord(lignes: LigneStock[]): LigneStock[] {
  return [...lignes].sort((a, b) => Number(prixVise(b).atteint) - Number(prixVise(a).atteint));
}
