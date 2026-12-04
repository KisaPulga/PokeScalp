import "server-only";
import { headers } from "next/headers";

// Adresse du site d'où vient la requête (ex. http://localhost:3000 ou l'URL Vercel).
// Sert à construire les liens envoyés par email. Supabase n'accepte de toute façon
// que les adresses déclarées dans Authentication > URL Configuration > Redirect URLs.
export async function getOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}
