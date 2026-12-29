import "server-only";
import { createClient } from "@/lib/supabase/server";
import { toutesLesLignes } from "./pagination";
import type { Database, Enums, Json, TablesInsert, TablesUpdate } from "@/types/database.types";

type VenteArgs = Database["public"]["Functions"]["enregistrer_vente"]["Args"];

export type ListeQuery = {
  flux?: Enums<"flux_operation">;
  idSerie?: string;
  type?: Enums<"type_operation">;
  recherche?: string;
  // Dates incluses (historique filtré par période).
  debut?: string;
  fin?: string;
  offset: number;
  limit: number;
};

// Seulement ce que le stock affiche.
const COLONNES_STOCK =
  "id_operation, type_operation, flux, id_produit, produit_nom, nom_libre, type_libelle, sous_type_libelle, nom_libre_requis, id_gradation, gradation_libelle, note_gradation, label_gradation, id_serie, serie_libelle, image_url, image_affichee, photo_perso, photo_perso_dos, source_libelle, date_operation, quantite, quantite_restante, quantite_vendue, quantite_ouverte, afficher_collection, langue, prix_unitaire, prix_gradation, prix_booster, booster_total, booster_cartes, id_ouverture";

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

// Toutes les lectures passent par la vue operation_detail (security_invoker) :
// la RLS garantit que l'utilisateur ne voit que ses propres opérations.
export const operationRepository = {
  async list({ flux, idSerie, type, recherche, debut, fin, offset, limit }: ListeQuery) {
    const supabase = await createClient();
    let query = supabase.from("operation_detail").select("*", { count: "exact" });
    if (flux) query = query.eq("flux", flux);
    if (idSerie) query = query.eq("id_serie", idSerie);
    if (type) query = query.eq("type_operation", type);
    if (debut) query = query.gte("date_operation", debut);
    if (fin) query = query.lte("date_operation", fin);
    const or = filtreRecherche(recherche);
    if (or) query = query.or(or);
    return query
      .order("date_operation", { ascending: false })
      .order("created_at", { ascending: false })
      // Cartes ajoutées ensemble (« J'ai tout le set ») : par nom, pour s'y retrouver.
      .order("nom_libre")
      // Départage final : sans lui, des opérations créées au même instant (import) pourraient
      // apparaître sur deux pages ou sur aucune.
      .order("id_operation", { ascending: false })
      .range(offset, offset + limit - 1);
  },

  // Achats dont il reste des articles en stock, et lots ouverts (récapitulatif « Ouverts · hors stock »).
  // idSerie : seulement ceux d'une extension.
  async listStock(idSerie?: string) {
    const supabase = await createClient();
    return toutesLesLignes((from, to) => {
      let query = supabase
        .from("operation_detail")
        .select(COLONNES_STOCK)
        .eq("type_operation", "achat")
        .or("quantite_restante.gt.0,quantite_ouverte.gt.0");
      if (idSerie) query = query.eq("id_serie", idSerie);
      return query.order("produit_nom").order("date_operation").order("created_at").order("id_operation").range(from, to);
    });
  },

  // Quantités en stock rattachées à une extension (page Blocs) : rien d'autre à lire.
  async listQuantitesParSerie() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) =>
      supabase
        .from("operation_detail")
        .select("id_serie, quantite_restante")
        .eq("type_operation", "achat")
        .gt("quantite_restante", 0)
        .not("id_serie", "is", null)
        .order("id_operation")
        .range(from, to)
    );
  },

  // Colonnes utiles aux statistiques, pour toutes les opérations (la plus ancienne en premier).
  async listPourStats() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) =>
      supabase
        .from("operation_detail")
        .select(
          "type_operation, flux, date_operation, quantite, prix_unitaire, quantite_liee, cout_lie, quantite_vendue, quantite_ouverte, quantite_restante, type_libelle, afficher_collection"
        )
        .order("date_operation")
        .order("id_operation")
        .range(from, to)
    );
  },

  // Date de la toute première opération (pour "Tout" et la liste des années).
  async premiereDate(flux?: Enums<"flux_operation">) {
    const supabase = await createClient();
    let query = supabase.from("operation").select("date_operation");
    if (flux) query = query.eq("flux", flux);
    return query.order("date_operation").limit(1).maybeSingle();
  },

  // Une seule suffit : l'option Random ne se désactive plus.
  async uneOperationRandom() {
    const supabase = await createClient();
    return supabase.from("operation").select("id_operation").eq("flux", "random").limit(1).maybeSingle();
  },

  async getById(id: string) {
    const supabase = await createClient();
    return supabase.from("operation_detail").select("*").eq("id_operation", id).maybeSingle();
  },

  // Type et photos enregistrés avant une modification.
  async getAvantModification(id: string) {
    const supabase = await createClient();
    return supabase
      .from("operation")
      .select("type_operation, photo_perso, photo_perso_dos")
      .eq("id_operation", id)
      .maybeSingle();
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
        "id_operation, date_operation, created_at, quantite, prix_unitaire, prix_booster, quantite_restante, nom_libre, id_gradation, note_gradation, label_gradation, id_serie, langue, source_libelle"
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

  // Tous ou aucun : une seule requête.
  async insertAchats(data: TablesInsert<"operation">[]) {
    const supabase = await createClient();
    return supabase.from("operation").insert(data);
  },

  async updateAchat(id: string, data: TablesUpdate<"operation">) {
    const supabase = await createClient();
    return supabase.from("operation").update(data).eq("id_operation", id).select("id_operation").single();
  },

  async enregistrerVente(args: VenteArgs) {
    const supabase = await createClient();
    return supabase.rpc("enregistrer_vente", args);
  },

  async enregistrerVentes(idSource: string, date: string, ventes: Json) {
    const supabase = await createClient();
    return supabase.rpc("enregistrer_ventes", { p_id_source: idSource, p_date_operation: date, p_ventes: ventes });
  },

  // Articles ouverts de la Collection, le plus récent d'abord.
  async listOuvertures() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) =>
      supabase
        .from("operation_detail")
        .select("id_operation, produit_nom, nom_libre, id_serie, date_operation")
        .eq("type_operation", "achat")
        .eq("flux", "collection")
        .gt("quantite_ouverte", 0)
        .order("date_operation", { ascending: false })
        .order("id_operation")
        .range(from, to)
    );
  },

  // Article ouvert dont viennent des cartes de booster (null : aucun). La base vérifie qu'il est à moi, et ouvert.
  async lierOuverture(ids: string[], idOuverture: string | null) {
    const supabase = await createClient();
    return supabase.from("operation").update({ id_ouverture: idOuverture }).in("id_operation", ids);
  },

  async ouvrir(id: string, quantite: number) {
    const supabase = await createClient();
    return supabase.rpc("ouvrir_achat", { p_id_operation: id, p_quantite: quantite });
  },

  async modifierVente(id: string, args: VenteArgs) {
    const supabase = await createClient();
    return supabase.rpc("modifier_vente", { ...args, p_id_operation: id });
  },

  // Renvoie les photos de l'opération supprimée (null : elle n'existe pas, ou n'est pas à l'utilisateur).
  async delete(id: string) {
    const supabase = await createClient();
    return supabase.from("operation").delete().eq("id_operation", id).select("photo_perso, photo_perso_dos").maybeSingle();
  },
};
