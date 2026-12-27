import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database.types";

// Rafraîchit la session Supabase à chaque requête et renvoie la réponse
// (avec les cookies à jour), si l'utilisateur est connecté, et s'il doit encore passer par la page de bienvenue.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options: CookieOptions }[],
          headers: Record<string, string>
        ) {
          // Les cookies mis à jour sont copiés dans la requête (pour les pages)
          // et dans la réponse (pour le navigateur).
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    }
  );

  // Ne rien mettre entre createServerClient et getClaims (recommandation Supabase).
  // getClaims vérifie le JWT et déclenche setAll si le jeton doit être rafraîchi.
  const { data } = await supabase.auth.getClaims();

  return {
    response,
    isAuthenticated: Boolean(data?.claims),
    // Posé à l'inscription, enlevé à la fin de la page. Absent des comptes créés avant elle.
    nouveau: data?.claims.user_metadata?.bienvenue === true,
  };
}
