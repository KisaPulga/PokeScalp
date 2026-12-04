// Réponse standard d'une server action, partagée entre serveur et navigateur.
// fieldErrors : messages à afficher sous un champ précis du formulaire.
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };
