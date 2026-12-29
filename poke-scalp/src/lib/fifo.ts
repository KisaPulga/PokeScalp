// Règles de calcul autour des ventes et du stock (fonctions pures, sans accès base).

export type Lien = { id_operation_achat: string; quantite: number };

// Achat pouvant être lié à une vente. `disponible` = articles encore libres pour cette vente.
export type AchatDisponible = {
  id_operation: string;
  date_operation: string;
  created_at: string;
  quantite: number;
  prix_unitaire: number;
  // Carte de booster : part calculée des articles ouverts. Pour info : déjà dans les dépenses, jamais dans le bénéfice.
  part_booster: number | null;
  disponible: number;
  source_libelle: string;
};

// FIFO : on prend dans les achats les plus anciens d'abord, jusqu'à couvrir la quantité vendue.
// `achats` doit être trié du plus ancien au plus récent.
export function proposerFifo(achats: Pick<AchatDisponible, "id_operation" | "disponible">[], quantite: number): Lien[] {
  const liens: Lien[] = [];
  let reste = Math.max(0, Math.floor(quantite));
  for (const achat of achats) {
    if (reste === 0) break;
    const pris = Math.min(reste, achat.disponible);
    if (pris > 0) {
      liens.push({ id_operation_achat: achat.id_operation, quantite: pris });
      reste -= pris;
    }
  }
  return liens;
}

export function totalLie(liens: Lien[]): number {
  return liens.reduce((sum, l) => sum + l.quantite, 0);
}

// Coût d'acquisition réel des articles liés (pas de prix moyen).
export function coutLie(liens: Lien[], achats: Pick<AchatDisponible, "id_operation" | "prix_unitaire">[]): number {
  const prix = new Map(achats.map((a) => [a.id_operation, a.prix_unitaire]));
  return arrondi(liens.reduce((sum, l) => sum + l.quantite * (prix.get(l.id_operation_achat) ?? 0), 0));
}

// Bénéfice d'une vente : prix de tous les articles vendus moins le coût des achats liés. Un article sans achat
// associé (tiré d'un booster ouvert, acheté avant l'app...) n'a pas de coût : sa vente est un bénéfice pur
// (la dépense a déjà été comptée ailleurs, ex. le booster ouvert).
export function beneficeVente(prixUnitaireVente: number, quantiteVendue: number, coutLieTotal: number): number {
  return arrondi(quantiteVendue * prixUnitaireVente - coutLieTotal);
}

export function arrondi(value: number): number {
  return Math.round(value * 100) / 100;
}
