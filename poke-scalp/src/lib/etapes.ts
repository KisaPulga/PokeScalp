// Étapes par lesquelles chaque compte passe une fois, anciens comptes compris : la page de bienvenue, puis la visite du
// guide. Une étape terminée est marquée false dans les métadonnées du compte (auth.repository.ts) ; sans marque, elle
// reste à faire. Ce n'est que de l'affichage : aucune règle de sécurité n'en dépend.
export type Etape = "bienvenue" | "visite";

export function etapeAFaire(metadonnees: Record<string, unknown> | null | undefined, etape: Etape) {
  return Boolean(metadonnees) && metadonnees?.[etape] !== false;
}
