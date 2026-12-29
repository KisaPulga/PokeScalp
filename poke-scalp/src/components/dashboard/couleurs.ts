// Dépenses en brique, ventes en jaune pâle, bénéfice en vert (palette vérifiée sur le fond sombre, daltonisme compris).
export const COULEURS = { depenses: "var(--loss)", ventes: "var(--vente)", benefice: "var(--success)" } as const;

// Texte d'un montant : blanc à 0 ; sinon rouge (dépenses), jaune pâle (ventes), vert ou rouge (bénéfice).
export function couleurMontant(cle: string, valeur: number): string | false {
  if (valeur === 0) return false;
  if (cle === "depenses") return "text-loss";
  if (cle === "ventes") return "text-vente";
  return valeur > 0 ? "text-success" : "text-loss";
}
