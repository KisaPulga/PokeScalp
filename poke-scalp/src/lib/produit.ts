// Choix du produit dans le formulaire, une fois le type et la série choisis (fonctions pures).

type Produit = { id_produit: string; nom: string; id_serie: string | null };

// Série choisie : ses produits ; si elle n'en a aucun de ce type, les produits sans série
// (ex. le produit générique « Carte », ou des accessoires). Sans série : tous.
export function produitsPourSerie<P extends Produit>(produits: P[], idSerie: string): P[] {
  if (!idSerie) return produits;
  const deLaSerie = produits.filter((p) => p.id_serie === idSerie);
  return deLaSerie.length > 0 ? deLaSerie : produits.filter((p) => !p.id_serie);
}

// Produit choisi d'office : le seul proposé, sinon le produit standard nommé « <type> <série> »
// (ex. ETB + 30ᵉ Anniversaire -> « ETB 30ᵉ Anniversaire », plutôt que l'ETB Pokémon Center).
export function produitParDefaut<P extends Produit>(
  candidats: P[],
  libelleType: string | null,
  serieNom: string | null
): P | null {
  if (candidats.length === 1) return candidats[0];
  if (!libelleType || !serieNom) return null;
  const nom = `${libelleType} ${serieNom}`.toLowerCase();
  return candidats.find((p) => p.nom.toLowerCase() === nom) ?? null;
}
