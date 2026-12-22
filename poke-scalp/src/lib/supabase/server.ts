import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cache } from "react";
import { cookies } from "next/headers";
import type { Database } from "@/types/database.types";

// Client Supabase côté serveur (Server Components, Server Actions, Route Handlers).
// Il lit et écrit la session dans les cookies Next.js.
// cache() : un seul client par requête, partagé par toutes les lectures d'une même page.
export const createClient = cache(async () => {
  const cookieStore = await cookies();
  const { url, key } = getSupabaseEnv();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Appelé depuis un Server Component : les cookies sont en lecture seule.
          // Le proxy (src/proxy.ts) se charge de rafraîchir la session.
        }
      },
    },
  });
});

export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase n'est pas configuré : renseigne NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY dans poke-scalp/.env.local, puis redémarre le serveur."
    );
  }
  return { url, key };
}
