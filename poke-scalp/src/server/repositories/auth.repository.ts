import "server-only";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export const authRepository = {
  async signIn(email: string, password: string) {
    const supabase = await createClient();
    return supabase.auth.signInWithPassword({ email, password });
  },
  async signUp(email: string, password: string, emailRedirectTo: string) {
    const supabase = await createClient();
    // bienvenue : le compte passera par la page de bienvenue (src/proxy.ts). En attendant qu'il y choisisse son
    // pseudo, le trigger SQL handle_new_user lui en donne un provisoire (joueur_xxxxxx).
    // visite : à sa première arrivée sur l'accueil, il sera emmené au guide (components/visite).
    return supabase.auth.signUp({ email, password, options: { data: { bienvenue: true, visite: true }, emailRedirectTo } });
  },
  // Enlève une des marques posées à l'inscription.
  async terminerEtape(etape: "bienvenue" | "visite") {
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ data: { [etape]: false } });
    if (error) return { error };
    // La marque est aussi dans le jeton de session : il faut en demander un nouveau.
    return supabase.auth.refreshSession();
  },
  async signOut() {
    const supabase = await createClient();
    return supabase.auth.signOut();
  },
  async sendPasswordReset(email: string, redirectTo: string) {
    const supabase = await createClient();
    return supabase.auth.resetPasswordForEmail(email, { redirectTo });
  },
  async updatePassword(password: string) {
    const supabase = await createClient();
    return supabase.auth.updateUser({ password });
  },
  async verifyOtp(tokenHash: string, type: EmailOtpType) {
    const supabase = await createClient();
    return supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  },
  async exchangeCodeForSession(code: string) {
    const supabase = await createClient();
    return supabase.auth.exchangeCodeForSession(code);
  },
  async isPseudoAvailable(pseudo: string) {
    const supabase = await createClient();
    return supabase.rpc("pseudo_disponible", { p_pseudo: pseudo });
  },
};
