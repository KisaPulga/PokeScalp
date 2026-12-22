import "server-only";

// Garde en mémoire du serveur, quelques minutes, une donnée identique pour TOUS les utilisateurs connectés
// (types, séries, produits validés). Jamais de donnée personnelle ici : elle serait servie à tout le monde.
// Seul un résultat complet est gardé : une lecture qui échoue n'est pas retenue.
export function enMemoire<T>(lire: () => Promise<T>, minutes: number) {
  let garde: { valeur: T; expire: number } | null = null;
  return {
    async get(): Promise<T> {
      if (garde && garde.expire > Date.now()) return garde.valeur;
      const valeur = await lire();
      garde = { valeur, expire: Date.now() + minutes * 60_000 };
      return valeur;
    },
    // Valeur déjà en mémoire, sans rien lire.
    dejaLue(): T | null {
      return garde && garde.expire > Date.now() ? garde.valeur : null;
    },
    vider() {
      garde = null;
    },
  };
}
