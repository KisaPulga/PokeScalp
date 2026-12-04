import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { authService } from "@/server/services/auth.service";

// Lien reçu par email (confirmation d'inscription, mot de passe oublié). Deux formats possibles :
// - modèle d'email par défaut de Supabase : /auth/confirm?code=...&next=/main
// - modèle personnalisé (nécessite un SMTP perso) : /auth/confirm?token_hash=...&type=email&next=/main
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"));

  let ok = false;
  if (code) {
    ok = await authService.exchangeCode(code);
  } else if (tokenHash && type) {
    ok = await authService.verifyEmail(tokenHash, type);
  }

  redirect(ok ? next : "/signin?erreur=lien");
}

// N'accepte qu'un chemin interne, pour éviter les redirections vers un autre site.
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/main";
}
