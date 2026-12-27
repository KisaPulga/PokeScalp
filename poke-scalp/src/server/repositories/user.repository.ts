import "server-only";
import { etapeAFaire } from "@/lib/etapes";
import { createClient } from "@/lib/supabase/server";

// visite : ce compte n'a pas encore été emmené au guide. logo : il n'a pas encore validé le message du nouveau logo.
export type CurrentUser = { id: string; email: string | null; visite: boolean; logo: boolean };

export const userRepository = {
  async getCurrentUser(): Promise<CurrentUser | null> {
    const supabase = await createClient();
    // getClaims vérifie la signature du jeton de session (jamais getSession côté serveur).
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data) return null;
    return {
      id: data.claims.sub,
      email: data.claims.email ?? null,
      visite: etapeAFaire(data.claims.user_metadata, "visite"),
      logo: etapeAFaire(data.claims.user_metadata, "logo"),
    };
  },
  async getProfil(idUser: string) {
    const supabase = await createClient();
    return supabase
      .from("profil")
      .select("id_user, pseudo, is_admin, masquer_investissement, random_actif, created_at")
      .eq("id_user", idUser)
      .single();
  },
  // La base n'autorise la modification que du pseudo, de la confidentialité et de l'option Random (droits par colonne + RLS).
  async updatePseudo(idUser: string, pseudo: string) {
    const supabase = await createClient();
    return supabase.from("profil").update({ pseudo }).eq("id_user", idUser).select("pseudo").single();
  },
  async updateRandom(idUser: string, actif: boolean) {
    const supabase = await createClient();
    return supabase.from("profil").update({ random_actif: actif }).eq("id_user", idUser).select("random_actif").single();
  },
};
