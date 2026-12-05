import "server-only";
import { createClient } from "@/lib/supabase/server";
import { toutesLesLignes } from "./pagination";
import type { TablesInsert } from "@/types/database.types";

// Recherche exacte insensible à la casse : %, _ et \ sont échappés.
function echapperLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

const PRODUIT_COLUMNS = "id_produit, nom, statut, id_type_item, id_serie, image_url, serie(nom)";

// Référentiels utilisés par le formulaire d'opération.
// La RLS limite les produits visibles : approuvés + ceux "en attente" créés par l'utilisateur.
export const catalogueRepository = {
  // Le catalogue dépasse 1000 produits : lu page par page.
  async getProduits() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) =>
      supabase.from("produit").select(PRODUIT_COLUMNS).order("nom").order("id_produit").range(from, to)
    );
  },
  async getProduit(id: string) {
    const supabase = await createClient();
    return supabase
      .from("produit")
      .select("id_produit, nom, statut, id_type_item, id_serie, type_item(nom_libre_requis)")
      .eq("id_produit", id)
      .maybeSingle();
  },
  async findProduit(nom: string, idTypeItem: string, idSerie: string | null) {
    const supabase = await createClient();
    let query = supabase.from("produit").select("id_produit, nom").eq("id_type_item", idTypeItem).ilike("nom", echapperLike(nom));
    query = idSerie ? query.eq("id_serie", idSerie) : query.is("id_serie", null);
    return query.limit(1).maybeSingle();
  },
  async createProduit(data: TablesInsert<"produit">) {
    const supabase = await createClient();
    return supabase.from("produit").insert(data).select(PRODUIT_COLUMNS).single();
  },
  async getTypes() {
    const supabase = await createClient();
    return supabase.from("type_item").select("*").order("libelle");
  },
  async getSources() {
    const supabase = await createClient();
    return supabase.from("source").select("*").order("libelle");
  },
  async getGradations() {
    const supabase = await createClient();
    return supabase.from("gradation").select("*").order("libelle");
  },
  // Extensions, de la plus récente à la plus ancienne.
  async getSeries() {
    const supabase = await createClient();
    return supabase
      .from("serie")
      .select("*")
      .order("date_sortie", { ascending: false, nullsFirst: false })
      .order("nom");
  },
  async getSerie(id: string) {
    const supabase = await createClient();
    return supabase.from("serie").select("*, bloc(nom, logo_url)").eq("id_serie", id).maybeSingle();
  },
  async getBlocs() {
    const supabase = await createClient();
    return supabase.from("bloc").select("*").order("ordre");
  },
};
