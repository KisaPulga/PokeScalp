import "server-only";
import type { EmailOtpType } from "@supabase/supabase-js";
import { type Etape, etapeAFaire } from "@/lib/etapes";
import { authRepository } from "../repositories/auth.repository";
import { BusinessError, throwIfDbError } from "../error";

const RATE_LIMIT = "Trop de tentatives, réessaie dans quelques minutes.";

export const authService = {
  // Retourne true si le compte n'est pas encore passé par la page de bienvenue.
  async signIn(email: string, password: string) {
    const { data, error } = await authRepository.signIn(email, password);
    if (!error) return etapeAFaire(data.user.user_metadata, "bienvenue");
    switch (error.code) {
      case "email_not_confirmed":
        throw new BusinessError("Confirme ton email avant de te connecter (lien reçu à l'inscription).");
      case "over_request_rate_limit":
        throw new BusinessError(RATE_LIMIT);
    }
    throw new BusinessError("Email ou mot de passe incorrect.");
  },

  async isPseudoAvailable(pseudo: string) {
    const { data, error } = await authRepository.isPseudoAvailable(pseudo);
    throwIfDbError(error);
    return data === true;
  },

  async signUp(email: string, password: string, emailRedirectTo: string) {
    const { data, error } = await authRepository.signUp(email, password, emailRedirectTo);
    if (error) {
      switch (error.code) {
        case "user_already_exists":
        case "email_exists":
          throw new BusinessError("Cet email est déjà utilisé.", "email");
        case "weak_password":
          throw new BusinessError("Mot de passe trop faible.", "password");
        case "over_email_send_rate_limit":
        case "over_request_rate_limit":
          throw new BusinessError(RATE_LIMIT);
      }
      console.error("Supabase signUp error:", error.code, error.message);
      throw new BusinessError("Erreur lors de l'inscription, réessaie plus tard.");
    }
    // Avec la confirmation d'email activée, Supabase ne renvoie pas d'erreur
    // pour un email déjà inscrit : il renvoie un utilisateur sans identité.
    if (data.user && data.user.identities?.length === 0) {
      throw new BusinessError("Cet email est déjà utilisé.", "email");
    }
  },

  // Fin de la page de bienvenue ou de la visite du guide : elle ne sera plus proposée.
  async terminerEtape(etape: Etape) {
    const { error } = await authRepository.terminerEtape(etape);
    if (!error) return;
    console.error("Supabase terminerEtape error:", error.code, error.message);
    throw new BusinessError("Impossible d'enregistrer pour le moment, réessaie dans un instant.");
  },

  async signOut() {
    const { error } = await authRepository.signOut();
    if (error) throw new Error(`Erreur à la déconnexion : ${error.message}`);
  },

  // Envoie le lien "mot de passe oublié". Ne dit jamais si l'email existe
  // (sinon on pourrait tester quels emails ont un compte).
  async sendPasswordReset(email: string, redirectTo: string) {
    const { error } = await authRepository.sendPasswordReset(email, redirectTo);
    if (!error) return;
    if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
      throw new BusinessError(RATE_LIMIT);
    }
    console.error("Supabase resetPasswordForEmail error:", error.code, error.message);
    throw new BusinessError("Impossible d'envoyer l'email pour le moment, réessaie plus tard.");
  },

  async updatePassword(password: string) {
    const { error } = await authRepository.updatePassword(password);
    if (!error) return;
    switch (error.code) {
      case "same_password":
        throw new BusinessError("Choisis un mot de passe différent de l'ancien.", "password");
      case "weak_password":
        throw new BusinessError("Mot de passe trop faible.", "password");
      case "reauthentication_needed":
      case "session_not_found":
        throw new BusinessError("Ta session a expiré : reconnecte-toi (ou refais une demande de mot de passe oublié).");
    }
    console.error("Supabase updateUser error:", error.code, error.message);
    throw new BusinessError("Impossible de modifier le mot de passe, réessaie plus tard.");
  },

  // Changement depuis le profil : on vérifie d'abord le mot de passe actuel.
  async changePassword(email: string, current: string, password: string) {
    const { error } = await authRepository.signIn(email, current);
    if (error) {
      if (error.code === "over_request_rate_limit") throw new BusinessError(RATE_LIMIT);
      throw new BusinessError("Mot de passe actuel incorrect.", "current");
    }
    await this.updatePassword(password);
  },

  // Lien avec modèle d'email personnalisé (?token_hash=...&type=...).
  // Retourne true si le lien est valide (l'utilisateur est alors connecté).
  async verifyEmail(tokenHash: string, type: EmailOtpType) {
    const { error } = await authRepository.verifyOtp(tokenHash, type);
    return !error;
  },

  // Lien du modèle d'email par défaut de Supabase (?code=...).
  // Ne marche que dans le navigateur où la demande a été faite.
  async exchangeCode(code: string) {
    const { error } = await authRepository.exchangeCodeForSession(code);
    return !error;
  },
};
