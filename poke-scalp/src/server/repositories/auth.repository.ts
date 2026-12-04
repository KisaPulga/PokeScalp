import "server-only";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export const authRepository = {
  async signIn(email: string, password: string) {
    const supabase = await createClient();
    return supabase.auth.signInWithPassword({ email, password });
  },
  async signUp(email: string, password: string, pseudo: string, emailRedirectTo: string) {
    const supabase = await createClient();
    // Le pseudo est stocké dans les métadonnées : le trigger SQL
    // handle_new_user s'en sert pour créer la ligne de "profil".
    return supabase.auth.signUp({ email, password, options: { data: { pseudo }, emailRedirectTo } });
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
