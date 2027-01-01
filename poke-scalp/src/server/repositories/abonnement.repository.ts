import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { TablesInsert } from "@/types/database.types";

// Seulement ceux de l'utilisateur, d'après la RLS.
export const abonnementRepository = {
  async liste() {
    const supabase = await createClient();
    return supabase
      .from("abonnement")
      .select("id_abonnement, nom, prix_mois, date_debut, date_fin")
      .order("date_debut", { ascending: false })
      .order("nom");
  },
  async creer(data: TablesInsert<"abonnement">) {
    const supabase = await createClient();
    return supabase.from("abonnement").insert(data);
  },
  async modifier(id: string, data: TablesInsert<"abonnement">) {
    const supabase = await createClient();
    return supabase.from("abonnement").update(data).eq("id_abonnement", id).select("id_abonnement").single();
  },
  async supprimer(id: string) {
    const supabase = await createClient();
    return supabase.from("abonnement").delete().eq("id_abonnement", id);
  },
};
