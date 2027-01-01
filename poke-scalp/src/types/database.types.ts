// Types de la base Supabase (schéma public).
// Écrit à la main d'après supabase/schema.sql.
// À remplacer par la version générée : `pnpm update-types` (voir README).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type FK<Name extends string, Col extends string, Ref extends string, RefCol extends string> = {
  foreignKeyName: Name;
  columns: [Col];
  isOneToOne: false;
  referencedRelation: Ref;
  referencedColumns: [RefCol];
};

export type Database = {
  public: {
    Tables: {
      profil: {
        Row: {
          id_user: string;
          pseudo: string;
          is_admin: boolean;
          masquer_investissement: boolean;
          random_actif: boolean;
          created_at: string;
        };
        Insert: {
          id_user: string;
          pseudo: string;
          is_admin?: boolean;
          masquer_investissement?: boolean;
          random_actif?: boolean;
          created_at?: string;
        };
        Update: {
          pseudo?: string;
          masquer_investissement?: boolean;
          random_actif?: boolean;
        };
        Relationships: [];
      };
      type_item: {
        // id_parent : null = type principal ; sinon précision de ce type (ex. ETB -> Scellé).
        Row: { id_type_item: string; libelle: string; nom_libre_requis: boolean; id_parent: string | null };
        Insert: { id_type_item?: string; libelle: string; nom_libre_requis?: boolean; id_parent?: string | null };
        Update: { libelle?: string; nom_libre_requis?: boolean; id_parent?: string | null };
        Relationships: [FK<"type_item_id_parent_fkey", "id_parent", "type_item", "id_type_item">];
      };
      bloc: {
        // ordre : 1 = affiché en haut (bloc le plus récent).
        Row: { id_bloc: string; nom: string; ordre: number; en_cours: boolean; logo_url: string | null };
        Insert: { id_bloc?: string; nom: string; ordre: number; en_cours?: boolean; logo_url?: string | null };
        Update: { nom?: string; ordre?: number; en_cours?: boolean; logo_url?: string | null };
        Relationships: [];
      };
      // Série = extension (Nuit Noire, Pokémon 151...).
      serie: {
        Row: {
          id_serie: string;
          nom: string;
          code: string | null;
          id_bloc: string | null;
          date_sortie: string | null;
          nb_cartes: number | null;
          logo_url: string | null;
          symbole_url: string | null;
          tcgdex_id: string | null;
          tcgplayer_group_id: number | null;
          tcgdex_complement: string | null;
          tcgplayer_complement: number | null;
          // extension japonaise (sinon : extension française et anglaise)
          japonaise: boolean;
          // extension française chez Valo.Data (prix du marché)
          valo_id: number | null;
        };
        Insert: {
          id_serie?: string;
          nom: string;
          code?: string | null;
          id_bloc?: string | null;
          date_sortie?: string | null;
          nb_cartes?: number | null;
          logo_url?: string | null;
          symbole_url?: string | null;
          tcgdex_id?: string | null;
          tcgplayer_group_id?: number | null;
          tcgdex_complement?: string | null;
          tcgplayer_complement?: number | null;
          japonaise?: boolean;
          valo_id?: number | null;
        };
        Update: {
          nom?: string;
          code?: string | null;
          id_bloc?: string | null;
          date_sortie?: string | null;
          nb_cartes?: number | null;
          logo_url?: string | null;
          symbole_url?: string | null;
          tcgdex_id?: string | null;
          tcgplayer_group_id?: number | null;
          tcgdex_complement?: string | null;
          tcgplayer_complement?: number | null;
          japonaise?: boolean;
          valo_id?: number | null;
        };
        Relationships: [FK<"serie_id_bloc_fkey", "id_bloc", "bloc", "id_bloc">];
      };
      source: {
        Row: { id_source: string; libelle: string; est_plateforme: boolean; created_by: string | null };
        Insert: { id_source?: string; libelle: string; est_plateforme?: boolean; created_by?: string | null };
        Update: { libelle?: string; est_plateforme?: boolean };
        Relationships: [];
      };
      gradation: {
        // avec_label : la société propose Gold / Black Label (ex. CCC).
        Row: { id_gradation: string; libelle: string; avec_label: boolean };
        Insert: { id_gradation?: string; libelle: string; avec_label?: boolean };
        Update: { libelle?: string; avec_label?: boolean };
        Relationships: [];
      };
      produit: {
        Row: {
          id_produit: string;
          nom: string;
          statut: Database["public"]["Enums"]["statut_produit"];
          id_type_item: string;
          id_serie: string | null;
          image_url: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id_produit?: string;
          nom: string;
          statut?: Database["public"]["Enums"]["statut_produit"];
          id_type_item: string;
          id_serie?: string | null;
          image_url?: string | null;
          created_by?: string | null;
        };
        Update: {
          nom?: string;
          statut?: Database["public"]["Enums"]["statut_produit"];
          id_type_item?: string;
          id_serie?: string | null;
          image_url?: string | null;
        };
        Relationships: [
          FK<"produit_id_type_item_fkey", "id_type_item", "type_item", "id_type_item">,
          FK<"produit_id_serie_fkey", "id_serie", "serie", "id_serie">,
          FK<"produit_created_by_fkey", "created_by", "profil", "id_user">,
        ];
      };
      operation: {
        Row: {
          id_operation: string;
          type_operation: Database["public"]["Enums"]["type_operation"];
          flux: Database["public"]["Enums"]["flux_operation"];
          quantite: number;
          prix_unitaire: number;
          date_operation: string;
          id_user: string;
          id_produit: string;
          id_source: string;
          nom_libre: string | null;
          id_gradation: string | null;
          note_gradation: number | null;
          label_gradation: Database["public"]["Enums"]["label_gradation"] | null;
          id_serie: string | null;
          image_url: string | null;
          photo_perso: string | null;
          prix_gradation: number;
          photo_perso_dos: string | null;
          quantite_ouverte: number;
          afficher_collection: boolean;
          langue: Database["public"]["Enums"]["langue_article"];
          id_ouverture: string | null;
          created_at: string;
        };
        Insert: {
          id_operation?: string;
          type_operation: Database["public"]["Enums"]["type_operation"];
          flux: Database["public"]["Enums"]["flux_operation"];
          quantite: number;
          prix_unitaire: number;
          date_operation?: string;
          id_user?: string;
          id_produit: string;
          id_source: string;
          nom_libre?: string | null;
          id_gradation?: string | null;
          note_gradation?: number | null;
          label_gradation?: Database["public"]["Enums"]["label_gradation"] | null;
          id_serie?: string | null;
          image_url?: string | null;
          photo_perso?: string | null;
          prix_gradation?: number;
          photo_perso_dos?: string | null;
          quantite_ouverte?: number;
          afficher_collection?: boolean;
          langue?: Database["public"]["Enums"]["langue_article"];
          id_ouverture?: string | null;
        };
        Update: {
          flux?: Database["public"]["Enums"]["flux_operation"];
          quantite?: number;
          prix_unitaire?: number;
          date_operation?: string;
          id_produit?: string;
          id_source?: string;
          nom_libre?: string | null;
          id_gradation?: string | null;
          note_gradation?: number | null;
          label_gradation?: Database["public"]["Enums"]["label_gradation"] | null;
          id_serie?: string | null;
          image_url?: string | null;
          photo_perso?: string | null;
          prix_gradation?: number;
          photo_perso_dos?: string | null;
          quantite_ouverte?: number;
          afficher_collection?: boolean;
          langue?: Database["public"]["Enums"]["langue_article"];
          id_ouverture?: string | null;
        };
        Relationships: [
          FK<"operation_id_user_fkey", "id_user", "profil", "id_user">,
          FK<"operation_id_produit_fkey", "id_produit", "produit", "id_produit">,
          FK<"operation_id_source_fkey", "id_source", "source", "id_source">,
          FK<"operation_id_gradation_fkey", "id_gradation", "gradation", "id_gradation">,
          FK<"operation_id_serie_fkey", "id_serie", "serie", "id_serie">,
        ];
      };
      lier: {
        Row: { id_operation_vente: string; id_operation_achat: string; quantite: number };
        Insert: { id_operation_vente: string; id_operation_achat: string; quantite: number };
        Update: { quantite?: number };
        Relationships: [
          FK<"lier_id_operation_vente_fkey", "id_operation_vente", "operation", "id_operation">,
          FK<"lier_id_operation_achat_fkey", "id_operation_achat", "operation", "id_operation">,
        ];
      };
      jeton_widget: {
        Row: { id_user: string; empreinte: string; created_at: string };
        Insert: { id_user: string; empreinte: string; created_at?: string };
        Update: { empreinte?: string; created_at?: string };
        Relationships: [FK<"jeton_widget_id_user_fkey", "id_user", "profil", "id_user">];
      };
      estimation: {
        Row: { id_operation: string; jour: string; valeur: number };
        Insert: { id_operation: string; jour?: string; valeur: number };
        Update: { valeur?: number };
        Relationships: [FK<"estimation_id_operation_fkey", "id_operation", "operation", "id_operation">];
      };
      abonnement: {
        Row: { id_abonnement: string; id_user: string; nom: string; prix_mois: number; date_debut: string; date_fin: string | null };
        Insert: { nom: string; prix_mois: number; date_debut: string; date_fin?: string | null };
        Update: { nom?: string; prix_mois?: number; date_debut?: string; date_fin?: string | null };
        Relationships: [FK<"abonnement_id_user_fkey", "id_user", "profil", "id_user">];
      };
      prix_vise: {
        Row: { id_operation: string; valeur: number; prevenu_le: string | null };
        Insert: { id_operation: string; valeur: number };
        Update: { valeur?: number };
        Relationships: [FK<"prix_vise_id_operation_fkey", "id_operation", "operation", "id_operation">];
      };
      groupe: {
        Row: { id_groupe: string; nom: string; date_creation: string; code_invitation: string };
        Insert: { id_groupe?: string; nom: string; date_creation?: string; code_invitation?: string };
        Update: { nom?: string };
        Relationships: [];
      };
      appartenir: {
        Row: {
          id_user: string;
          id_groupe: string;
          role: Database["public"]["Enums"]["role_groupe"];
          date_adhesion: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          FK<"appartenir_id_user_fkey", "id_user", "profil", "id_user">,
          FK<"appartenir_id_groupe_fkey", "id_groupe", "groupe", "id_groupe">,
        ];
      };
    };
    Views: {
      operation_detail: {
        Row: {
          id_operation: string;
          id_user: string;
          type_operation: Database["public"]["Enums"]["type_operation"];
          flux: Database["public"]["Enums"]["flux_operation"];
          quantite: number;
          prix_unitaire: number;
          prix_total: number;
          date_operation: string;
          created_at: string;
          nom_libre: string | null;
          id_produit: string;
          produit_nom: string;
          produit_statut: Database["public"]["Enums"]["statut_produit"];
          id_type_item: string;
          type_libelle: string;
          nom_libre_requis: boolean;
          id_serie: string | null;
          serie_libelle: string | null;
          id_source: string;
          source_libelle: string;
          est_plateforme: boolean;
          // achat uniquement
          quantite_vendue: number | null;
          quantite_restante: number | null;
          // vente uniquement
          quantite_liee: number | null;
          cout_lie: number | null;
          // précision du type principal (ex. ETB pour un scellé)
          sous_type_libelle: string | null;
          // cartes : société de gradation (null = loose)
          id_gradation: string | null;
          gradation_libelle: string | null;
          note_gradation: number | null;
          label_gradation: Database["public"]["Enums"]["label_gradation"] | null;
          image_url: string | null;
          image_affichee: string | null;
          photo_perso: string | null;
          prix_gradation: number | null;
          photo_perso_dos: string | null;
          // achat : articles ouverts (scellé / booster Collection), sortis du stock
          quantite_ouverte: number;
          // achat Collection d'une carte : false = seulement dans le Set, absente du stock
          afficher_collection: boolean;
          langue: Database["public"]["Enums"]["langue_article"];
          // carte tirée d'un booster : prix calculé (articles ouverts de la série ÷ cartes de booster), sinon null
          prix_booster: number | null;
          booster_total: number | null;
          booster_cartes: number | null;
          // carte de booster : article ouvert choisi à la main
          id_ouverture: string | null;
        };
        Relationships: [];
      };
      stock_achat: {
        Row: {
          id_operation: string;
          id_user: string;
          flux: Database["public"]["Enums"]["flux_operation"];
          id_produit: string;
          id_source: string;
          nom_libre: string | null;
          date_operation: string;
          created_at: string;
          quantite: number;
          prix_unitaire: number;
          quantite_vendue: number;
          quantite_restante: number;
          quantite_ouverte: number;
        };
        Relationships: [
          FK<"operation_id_produit_fkey", "id_produit", "produit", "id_produit">,
          FK<"operation_id_source_fkey", "id_source", "source", "id_source">,
        ];
      };
    };
    Functions: {
      is_admin: { Args: never; Returns: boolean };
      est_membre: { Args: { p_id_groupe: string }; Returns: boolean };
      partage_groupe: { Args: { p_id_user: string }; Returns: boolean };
      pseudo_disponible: { Args: { p_pseudo: string }; Returns: boolean };
      enregistrer_vente: { Args: VenteArgs; Returns: string };
      enregistrer_ventes: { Args: { p_id_source: string; p_date_operation: string; p_ventes: Json }; Returns: number };
      modifier_vente: { Args: VenteArgs & { p_id_operation: string }; Returns: undefined };
      fusionner_produit: { Args: { p_id_source: string; p_id_cible: string }; Returns: undefined };
      admin_articles_autre: {
        Args: never;
        Returns: {
          id_produit: string;
          nom: string;
          statut: Database["public"]["Enums"]["statut_produit"];
          type_libelle: string;
          id_serie: string | null;
          serie_nom: string | null;
          created_at: string;
          createur: string | null;
          nb_operations: number;
          nb_utilisateurs: number;
        }[];
      };
      ouvrir_achat: { Args: { p_id_operation: string; p_quantite: number }; Returns: number };
      creer_groupe: { Args: { p_nom: string }; Returns: string };
      rejoindre_groupe: { Args: { p_code: string }; Returns: string };
      quitter_groupe: { Args: { p_id_groupe: string }; Returns: undefined };
      creer_source: { Args: { p_libelle: string }; Returns: { id_source: string; libelle: string }[] };
      creer_jeton_widget: { Args: never; Returns: string };
      supprimer_jeton_widget: { Args: never; Returns: undefined };
      widget_stats: { Args: { p_jeton: string }; Returns: Json };
      mes_cotes: {
        Args: never;
        Returns: {
          id_operation: string;
          prix: number | null;
          prix_fr: number | null;
          prix_fr_date: string | null;
          tendance: number | null;
          tendance_date: string | null;
          ebay_fr: number | null;
          ebay_fr_date: string | null;
          ebay_fr_ventes: number | null;
          estimation: number | null;
          estimation_date: string | null;
        }[];
      };
      valeur_collection: {
        Args: never;
        Returns: { jour: string; valeur: number; achat: number; avec_prix: boolean; ouvert: number }[];
      };
      creer_jeton_cotes: { Args: never; Returns: string };
      etat_cotes: { Args: never; Returns: Json };
      articles_a_coter: { Args: { p_jeton: string }; Returns: Json };
      enregistrer_cotes: { Args: { p_jeton: string; p_cotes: Json }; Returns: number };
      enregistrer_appareil: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string }; Returns: undefined };
      retirer_appareil: { Args: { p_endpoint: string }; Returns: undefined };
      scans_restants: { Args: never; Returns: number };
      utiliser_scan: { Args: never; Returns: number };
      mes_amis: { Args: never; Returns: { id_user: string; pseudo: string; etat: string; benefice: number | null }[] };
      duel: { Args: { p_ami: string }; Returns: Json };
      demander_ami: { Args: { p_id_user: string }; Returns: boolean };
      accepter_ami: { Args: { p_id_user: string }; Returns: undefined };
      retirer_ami: { Args: { p_id_user: string }; Returns: undefined };
      cles_notifications: { Args: { p_jeton: string; p_publique?: string; p_privee?: string }; Returns: Json };
      prix_atteints: { Args: { p_jeton: string }; Returns: Json };
      demandes_a_annoncer: { Args: { p_jeton: string; p_destinataire?: string }; Returns: Json };
      demandes_annoncees: { Args: { p_jeton: string; p_destinataire: string; p_demandeurs: string[] }; Returns: undefined };
      notifications_envoyees: { Args: { p_jeton: string; p_ids: string[]; p_perimes: string[] }; Returns: undefined };
    };
    Enums: {
      type_operation: "achat" | "vente";
      langue_article: "fr" | "en" | "ja";
      flux_operation: "scalp" | "collection" | "random";
      statut_produit: "pending" | "approved";
      role_groupe: "createur" | "membre";
      label_gradation: "gold" | "black";
    };
    CompositeTypes: { [_ in never]: never };
  };
};

// Paramètres communs de enregistrer_vente / modifier_vente.
type VenteArgs = {
  p_flux: Database["public"]["Enums"]["flux_operation"];
  p_id_produit: string;
  p_id_source: string;
  p_quantite: number;
  p_prix_unitaire: number;
  p_date_operation: string;
  p_nom_libre: string | null;
  p_id_gradation: string | null;
  p_note_gradation: number | null;
  p_label_gradation: Database["public"]["Enums"]["label_gradation"] | null;
  p_id_serie: string | null;
  p_image_url: string | null;
  p_photo_perso: string | null;
  // [{ id_operation_achat, quantite }]
  p_liens: Json;
  p_langue: Database["public"]["Enums"]["langue_article"];
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type Views<T extends keyof PublicSchema["Views"]> = PublicSchema["Views"][T]["Row"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
