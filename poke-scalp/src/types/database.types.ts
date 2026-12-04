// Types de la base Supabase (schéma public).
// Écrit à la main pour correspondre à la migration 20261204120000_remise_a_niveau.sql.
// À remplacer par la version générée : `pnpm update-types` (voir README).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      operation: {
        Row: {
          id_operation: number;
          date_operation: string;
          quantite: number;
          prix_unitaire: number;
          type_operation: string;
          flux: string | null;
          nom_libre: string | null;
          id_source: number | null;
          id_produit: number;
          id_user: string;
          id_achat_origine: number | null;
        };
        Insert: {
          id_operation?: number;
          date_operation?: string;
          quantite: number;
          prix_unitaire: number;
          type_operation: string;
          flux?: string | null;
          nom_libre?: string | null;
          id_source?: number | null;
          id_produit: number;
          id_user?: string;
          id_achat_origine?: number | null;
        };
        Update: {
          id_operation?: number;
          date_operation?: string;
          quantite?: number;
          prix_unitaire?: number;
          type_operation?: string;
          flux?: string | null;
          nom_libre?: string | null;
          id_source?: number | null;
          id_produit?: number;
          id_user?: string;
          id_achat_origine?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "operation_id_achat_origine_fkey";
            columns: ["id_achat_origine"];
            isOneToOne: false;
            referencedRelation: "operation";
            referencedColumns: ["id_operation"];
          },
          {
            foreignKeyName: "operation_id_produit_fkey";
            columns: ["id_produit"];
            isOneToOne: false;
            referencedRelation: "produit";
            referencedColumns: ["id_produit"];
          },
          {
            foreignKeyName: "operation_id_source_fkey";
            columns: ["id_source"];
            isOneToOne: false;
            referencedRelation: "source";
            referencedColumns: ["id_source"];
          },
          {
            foreignKeyName: "operation_id_user_fkey";
            columns: ["id_user"];
            isOneToOne: false;
            referencedRelation: "profil";
            referencedColumns: ["id_user"];
          },
        ];
      };
      produit: {
        Row: {
          id_produit: number;
          nom: string;
          id_serie: number;
          statut: string | null;
          id_type_item: number;
        };
        Insert: {
          id_produit?: number;
          nom: string;
          id_serie: number;
          statut?: string | null;
          id_type_item: number;
        };
        Update: {
          id_produit?: number;
          nom?: string;
          id_serie?: number;
          statut?: string | null;
          id_type_item?: number;
        };
        Relationships: [
          {
            foreignKeyName: "produit_id_serie_fkey";
            columns: ["id_serie"];
            isOneToOne: false;
            referencedRelation: "serie";
            referencedColumns: ["id_serie"];
          },
          {
            foreignKeyName: "produit_id_type_item_fkey";
            columns: ["id_type_item"];
            isOneToOne: false;
            referencedRelation: "type_item";
            referencedColumns: ["id_type_item"];
          },
        ];
      };
      profil: {
        Row: {
          id_user: string;
          pseudo: string;
          id_role: number;
        };
        Insert: {
          id_user: string;
          pseudo: string;
          id_role: number;
        };
        Update: {
          id_user?: string;
          pseudo?: string;
          id_role?: number;
        };
        Relationships: [
          {
            foreignKeyName: "profil_id_role_fkey";
            columns: ["id_role"];
            isOneToOne: false;
            referencedRelation: "role";
            referencedColumns: ["id_role"];
          },
        ];
      };
      role: {
        Row: {
          id_role: number;
          libelle: string;
          niveau: number;
        };
        Insert: {
          id_role?: number;
          libelle: string;
          niveau: number;
        };
        Update: {
          id_role?: number;
          libelle?: string;
          niveau?: number;
        };
        Relationships: [];
      };
      serie: {
        Row: {
          id_serie: number;
          libelle: string;
        };
        Insert: {
          id_serie?: number;
          libelle: string;
        };
        Update: {
          id_serie?: number;
          libelle?: string;
        };
        Relationships: [];
      };
      source: {
        Row: {
          id_source: number;
          libelle: string;
        };
        Insert: {
          id_source?: number;
          libelle: string;
        };
        Update: {
          id_source?: number;
          libelle?: string;
        };
        Relationships: [];
      };
      type_item: {
        Row: {
          id_type_item: number;
          libelle: string;
        };
        Insert: {
          id_type_item?: number;
          libelle: string;
        };
        Update: {
          id_type_item?: number;
          libelle?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_admin: { Args: never; Returns: boolean };
      pseudo_disponible: { Args: { p_pseudo: string }; Returns: boolean };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicTables = Database["public"]["Tables"];

export type Tables<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type TablesInsert<T extends keyof PublicTables> = PublicTables[T]["Insert"];
export type TablesUpdate<T extends keyof PublicTables> = PublicTables[T]["Update"];
