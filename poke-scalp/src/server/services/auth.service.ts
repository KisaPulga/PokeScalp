import "server-only";
import type { EmailOtpType } from "@supabase/supabase-js";
import { authRepository } from "../repositories/auth.repository";
import { BusinessError, throwIfDbError } from "../error";

export const authService = {
  async signIn(email: string, password: string) {
    const { error } = await authRepository.signIn(email, password);
    if (error) {
      if (error.code === "email_not_confirmed") {
        throw new BusinessError("Confirme ton email avant de te connecter.");
      }
      throw new BusinessError("Email ou mot de passe incorrect.");
    }
  },

  async signUp(email: string, password: string, pseudo: string, emailRedirectTo?: string) {
    const { data: available, error: rpcError } = await authRepository.isPseudoAvailable(pseudo);
    throwIfDbError(rpcError);
    if (!available) throw new BusinessError("Ce pseudo est déjà pris.");

    const { data, error } = await authRepository.signUp(email, password, pseudo, emailRedirectTo);
    if (error) {
      switch (error.code) {
        case "user_already_exists":
        case "email_exists":
          throw new BusinessError("Cet email est déjà utilisé.");
        case "weak_password":
          throw new BusinessError("Mot de passe trop faible.");
        case "over_email_send_rate_limit":
          throw new BusinessError("Trop de tentatives, réessaie dans quelques minutes.");
      }
      console.error("Supabase signUp error:", error.code, error.message);
      throw new BusinessError("Erreur lors de l'inscription.");
    }
    // Avec la confirmation d'email activée, Supabase ne renvoie pas d'erreur
    // pour un email déjà inscrit : il renvoie un utilisateur sans identité.
    if (data.user && data.user.identities?.length === 0) {
      throw new BusinessError("Cet email est déjà utilisé.");
    }
  },

  async signOut() {
    const { error } = await authRepository.signOut();
    if (error) throw new Error(`Erreur à la déconnexion : ${error.message}`);
  },

  // Lien avec modèle d'email personnalisé (?token_hash=...&type=...).
  // Retourne true si le lien est valide (l'utilisateur est alors connecté).
  async verifyEmail(tokenHash: string, type: EmailOtpType) {
    const { error } = await authRepository.verifyOtp(tokenHash, type);
    return !error;
  },

  // Lien du modèle d'email par défaut de Supabase (?code=...).
  // Ne marche que dans le navigateur où l'inscription a été faite.
  async exchangeCode(code: string) {
    const { error } = await authRepository.exchangeCodeForSession(code);
    return !error;
  },
};
