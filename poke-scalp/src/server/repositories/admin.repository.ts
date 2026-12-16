import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/types/database.types";

// Administration du catalogue. Les droits sont vérifiés par la base (is_admin dans la RLS et les fonctions).
export const adminRepository = {
  async listArticlesAutre() {
    const supabase = await createClient();
    return supabase.rpc("admin_articles_autre");
  },
  async updateProduit(id: string, data: { nom: string; statut?: Enums<"statut_produit"> }) {
    const supabase = await createClient();
    return supabase.from("produit").update(data).eq("id_produit", id).select("id_produit").maybeSingle();
  },
  async deleteProduit(id: string) {
    const supabase = await createClient();
    return supabase.from("produit").delete().eq("id_produit", id).select("id_produit").maybeSingle();
  },
  async fusionner(idSource: string, idCible: string) {
    const supabase = await createClient();
    return supabase.rpc("fusionner_produit", { p_id_source: idSource, p_id_cible: idCible });
  },
};
