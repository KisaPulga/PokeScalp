import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database, Enums, TablesInsert, TablesUpdate } from "@/types/database.types";

type VenteArgs = Database["public"]["Functions"]["enregistrer_vente"]["Args"];

export type ListeQuery = {
  flux?: Enums<"flux_operation">;
  type?: Enums<"type_operation">;
  recherche?: string;
  offset: number;
  limit: number;
};

// Nettoie la recherche : les caractères spéciaux de PostgREST / LIKE sont retirés.
function motifRecherche(recherche: string): string | null {
  const propre = recherche.replace(/[%_\,()"'*:.]/g, " ").replace(/\s+/g, " ").trim();
  return propre ? `%${propre}%` : null;
}

function filtreRecherche(recherche: string | undefined): string | null {
  const motif = recherche ? motifRecherche(recherche) : null;
  if (!motif) return null;
  return ["produit_nom", "nom_libre", "serie_libelle", "type_libelle", "source_libelle"]
    .map((col) => `${col}.ilike.${motif}`)
    .join(",");
}

// Toutes les lectures passent par la vue operation_detail (security_invoker) :
// la RLS garantit que l'utilisateur ne voit que ses propres opérations.
export const operationRepository = {
  async list({ flux, type, recherche, offset, limit }: ListeQuery) {
    const supabase = await createClient();
    let query = supabase.from("operation_detail").select("*", { count: "exact" });
    if (flux) query = query.eq("flux", flux);
    if (type) query = query.eq("type_operation", type);
    const or = filtreRecherche(recherche);
    if (or) query = query.or(or);
    return query
      .order("date_operation", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
  },

  // Achats dont il reste des articles en stock.
  async listStock({ flux, recherche }: Pick<ListeQuery, "flux" | "recherche">) {
    const supabase = await createClient();
    let query = supabase.from("operation_detail").select("*").eq("type_operation", "achat").gt("quantite_restante", 0);
    if (flux) query = query.eq("flux", flux);
    const or = filtreRecherche(recherche);
    if (or) query = query.or(or);
    return query.order("produit_nom").order("date_operation").order("created_at").limit(2000);
  },

  async getById(id: string) {
    const supabase = await createClient();
    return supabase.from("operation_detail").select("*").eq("id_operation", id).maybeSingle();
  },

  async getByIds(ids: string[]) {
    const supabase = await createClient();
    return supabase.from("operation_detail").select("*").in("id_operation", ids);
  },

  async getLiensDeVente(idVente: string) {
    const supabase = await createClient();
    return supabase.from("lier").select("id_operation_achat, quantite").eq("id_operation_vente", idVente);
  },

  async getLiensDAchat(idAchat: string) {
    const supabase = await createClient();
    return supabase.from("lier").select("id_operation_vente, quantite").eq("id_operation_achat", idAchat);
  },

  // Achats compatibles avec une vente : même flux et produit, datés au plus tard le jour de la vente,
  // avec du stock restant (ou déjà liés à la vente en cours de modification).
  async getAchatsCompatibles(params: {
    flux: Enums<"flux_operation">;
    idProduit: string;
    dateMax: string;
    idsDejaLies: string[];
  }) {
    const supabase = await createClient();
    let query = supabase
      .from("operation_detail")
      .select("id_operation, date_operation, created_at, quantite, prix_unitaire, quantite_restante, nom_libre, source_libelle")
      .eq("type_operation", "achat")
      .eq("flux", params.flux)
      .eq("id_produit", params.idProduit)
      .lte("date_operation", params.dateMax);
    query =
      params.idsDejaLies.length > 0
        ? query.or(`quantite_restante.gt.0,id_operation.in.(${params.idsDejaLies.join(",")})`)
        : query.gt("quantite_restante", 0);
    return query.order("date_operation").order("created_at").limit(500);
  },

  async insertAchat(data: TablesInsert<"operation">) {
    const supabase = await createClient();
    return supabase.from("operation").insert(data).select("id_operation").single();
  },

  async updateAchat(id: string, data: TablesUpdate<"operation">) {
    const supabase = await createClient();
    return supabase.from("operation").update(data).eq("id_operation", id).select("id_operation").single();
  },

  async enregistrerVente(args: VenteArgs) {
    const supabase = await createClient();
    return supabase.rpc("enregistrer_vente", args);
  },

  async modifierVente(id: string, args: VenteArgs) {
    const supabase = await createClient();
    return supabase.rpc("modifier_vente", { ...args, p_id_operation: id });
  },

  async delete(id: string) {
    const supabase = await createClient();
    return supabase.from("operation").delete().eq("id_operation", id).select("id_operation").single();
  },
};
