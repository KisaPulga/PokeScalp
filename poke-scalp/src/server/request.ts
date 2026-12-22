import "server-only";
import { headers } from "next/headers";

// Adresse du site qui reçoit la requête (ex. http://localhost:3000 ou l'URL Vercel) ; jamais l'en-tête Origin, que
// l'expéditeur choisit librement.
// Sert à construire les liens envoyés par email. Supabase n'accepte de toute façon
// que les adresses déclarées dans Authentication > URL Configuration > Redirect URLs.
export async function getOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}
