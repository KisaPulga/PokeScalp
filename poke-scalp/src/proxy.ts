import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Pages réservées aux visiteurs non connectés (un utilisateur connecté va sur /main).
const GUEST_ONLY_PATHS = ["/signin", "/signup", "/forgot-password"];
// Pages accessibles sans être connecté. /reset-password n'en fait pas partie :
// on y arrive connecté grâce au lien reçu par email.
const PUBLIC_PATHS = ["/", ...GUEST_ONLY_PATHS];
// Par où chaque compte passe une fois (anciens compris) : pseudo, couleur du fond, catégorie Random.
const BIENVENUE_PATH = "/bienvenue";

export async function proxy(request: NextRequest) {
  const { response, isAuthenticated, bienvenue } = await updateSession(request);
  const { pathname } = request.nextUrl;

  const isPublic = PUBLIC_PATHS.includes(pathname) || pathname.startsWith("/auth/");

  if (!isAuthenticated && !isPublic) {
    return redirectKeepingCookies(request, response, "/signin");
  }
  if (isAuthenticated && GUEST_ONLY_PATHS.includes(pathname)) {
    return redirectKeepingCookies(request, response, bienvenue ? BIENVENUE_PATH : "/main");
  }
  // GET seulement : un enregistrement déjà en cours dans une page ouverte (POST) ne doit pas être perdu.
  const versBienvenue = bienvenue && request.method === "GET" && pathname !== "/reset-password";
  if (isAuthenticated && versBienvenue && !isPublic && pathname !== BIENVENUE_PATH) {
    return redirectKeepingCookies(request, response, BIENVENUE_PATH);
  }
  if (isAuthenticated && !bienvenue && pathname === BIENVENUE_PATH) {
    return redirectKeepingCookies(request, response, "/main");
  }
  return response;
}

// Une redirection doit garder les cookies de session éventuellement rafraîchis.
function redirectKeepingCookies(request: NextRequest, response: NextResponse, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  // Toutes les routes sauf les fichiers statiques, les images, le manifest de l'app et sw.js (lus sans session),
  // l'API du widget iPhone et le relevé des prix (identifiés par leur jeton, pas par une session).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js$|api/widget$|api/cotes$|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
