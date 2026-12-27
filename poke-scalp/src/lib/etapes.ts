// Étapes par lesquelles chaque compte passe une fois, anciens comptes compris : la page de bienvenue, puis la visite du
// guide. Les comptes d'avant le nouveau logo voient aussi, une fois, comment changer leur raccourci. Une étape terminée est marquée false dans les métadonnées du compte (auth.repository.ts) ; sans marque, elle
// reste à faire. Ce n'est que de l'affichage : aucune règle de sécurité n'en dépend.
export type Etape = "bienvenue" | "visite" | "logo";

// Mise en ligne du nouveau logo (V1.13.0) : un compte créé après a déjà la bonne icône.
const NOUVEAU_LOGO = Date.parse("2026-12-24T08:41:06Z");
export const avantNouveauLogo = (creeLe: string) => Date.parse(creeLe) < NOUVEAU_LOGO;

export function etapeAFaire(metadonnees: Record<string, unknown> | null | undefined, etape: Etape) {
  return Boolean(metadonnees) && metadonnees?.[etape] !== false;
}
