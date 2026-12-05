// Construit un lien vers `pathname` en gardant les paramètres actuels et en appliquant `changes`.
// Une valeur vide, nulle ou égale à `defaults[clé]` est retirée de l'URL.
export function hrefAvec(
  pathname: string,
  current: Record<string, string | number | undefined>,
  changes: Record<string, string | number | null | undefined>,
  defaults: Record<string, string | number> = {}
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...current, ...changes })) {
    if (value === undefined || value === null || value === "" || defaults[key] === value) continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

// Page où revenir après un formulaire (ex. « /stock?flux=scalp ») : seulement un chemin de l'application,
// jamais une autre adresse (« //site », « /\site » ou « https://… » sont refusés).
export function cheminRetour(valeur: unknown): string | null {
  if (typeof valeur !== "string" || valeur.length > 300) return null;
  return /^\/(?![/\\])[^\s\\]*$/.test(valeur) ? valeur : null;
}
