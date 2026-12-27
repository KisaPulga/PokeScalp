import "server-only";
import type { EmailOtpType } from "@supabase/supabase-js";
import type { Etape } from "@/lib/etapes";
import { createClient } from "@/lib/supabase/server";

export const authRepository = {
  async signIn(email: string, password: string) {
    const supabase = await createClient();
    return supabase.auth.signInWithPassword({ email, password });
  },
  async signUp(email: string, password: string, emailRedirectTo: string) {
    const supabase = await createClient();
    // Pas de pseudo ici : il est choisi sur la page de bienvenue. En attendant, le trigger SQL handle_new_user lui en donne un provisoire (joueur_xxxxxx).
    return supabase.auth.signUp({ email, password, options: { emailRedirectTo } });
  },
  // Marque une étape comme faite (src/lib/etapes.ts).
  async terminerEtape(etape: Etape) {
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
