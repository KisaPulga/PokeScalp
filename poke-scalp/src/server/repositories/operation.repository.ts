import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { PostgrestError } from "@supabase/supabase-js";
import type { Database, Enums, TablesInsert, TablesUpdate } from "@/types/database.types";

type VenteArgs = Database["public"]["Functions"]["enregistrer_vente"]["Args"];

export type ListeQuery = {
  flux?: Enums<"flux_operation">;
  idSerie?: string;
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
  return ["produit_nom", "nom_libre", "serie_libelle", "type_libelle", "sous_type_libelle", "gradation_libelle", "source_libelle"]
    .map((col) => `${col}.ilike.${motif}`)
    .join(",");
}

// Supabase renvoie au plus 1000 lignes par requête : on lit page par page.
// La requête doit avoir un ordre stable (on termine par id_operation).
const TAILLE_PAGE = 1000;
async function toutesLesLignes<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>
): Promise<{ data: T[] | null; error: PostgrestError | null }> {
  const lignes: T[] = [];
  for (let from = 0; ; from += TAILLE_PAGE) {
    const { data, error } = await page(from, from + TAILLE_PAGE - 1);
    if (error) return { data: null, error };
    lignes.push(...(data ?? []));
    if (!data || data.length < TAILLE_PAGE) return { data: lignes, error: null };
  }
}

// Toutes les lectures passent par la vue operation_detail (security_invoker) :
// la RLS garantit que l'utilisateur ne voit que ses propres opérations.
export const operationRepository = {
  async list({ flux, idSerie, type, recherche, offset, limit }: ListeQuery) {
    const supabase = await createClient();
    let query = supabase.from("operation_detail").select("*", { count: "exact" });
    if (flux) query = query.eq("flux", flux);
    if (idSerie) query = query.eq("id_serie", idSerie);
    if (type) query = query.eq("type_operation", type);
    const or = filtreRecherche(recherche);
    if (or) query = query.or(or);
    return query
      .order("date_operation", { ascending: false })
      .order("created_at", { ascending: false })
      // Départage final : sans lui, des opérations créées au même instant (import) pourraient
      // apparaître sur deux pages ou sur aucune.
      .order("id_operation", { ascending: false })
      .range(offset, offset + limit - 1);
  },

  // Achats dont il reste des articles en stock.
  async listStock({ flux, recherche }: Pick<ListeQuery, "flux" | "recherche">) {
    const supabase = await createClient();
    const or = filtreRecherche(recherche);
    return toutesLesLignes((from, to) => {
      let query = supabase.from("operation_detail").select("*").eq("type_operation", "achat").gt("quantite_restante", 0);
      if (flux) query = query.eq("flux", flux);
      if (or) query = query.or(or);
      return query.order("produit_nom").order("date_operation").order("created_at").order("id_operation").range(from, to);
    });
  },

  // Colonnes utiles aux statistiques, pour les opérations datées entre debut et fin (inclus).
  async listPourStats({ flux, debut, fin }: { flux?: Enums<"flux_operation">; debut: string; fin: string }) {
    const supabase = await createClient();
    return toutesLesLignes((from, to) => {
      let query = supabase
        .from("operation_detail")
        .select("type_operation, date_operation, quantite, prix_unitaire, quantite_liee, cout_lie")
        .gte("date_operation", debut)
        .lte("date_operation", fin);
      if (flux) query = query.eq("flux", flux);
      return query.order("date_operation").order("id_operation").range(from, to);
    });
  },

  // Date de la toute première opération (pour "Tout" et la liste des années).
  async premiereDate(flux?: Enums<"flux_operation">) {
    const supabase = await createClient();
    let query = supabase.from("operation").select("date_operation");
    if (flux) query = query.eq("flux", flux);
    return query.order("date_operation").limit(1).maybeSingle();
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
      .select(
        "id_operation, date_operation, created_at, quantite, prix_unitaire, quantite_restante, nom_libre, id_gradation, note_gradation, label_gradation, id_serie, source_libelle"
      )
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
