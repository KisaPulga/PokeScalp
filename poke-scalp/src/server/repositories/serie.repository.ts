import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { TablesInsert, TablesUpdate } from "@/types/database.types";

// Chaque écriture se termine par .select() : sans ça Supabase ne renvoie pas la ligne,
// et une modification bloquée par la RLS passerait inaperçue (0 ligne, pas d'erreur).
export const serieRepository = {
  async getAll() {
    const supabase = await createClient();
    return supabase.from("serie").select("*").order("date_sortie", { ascending: false, nullsFirst: false }).order("nom");
  },
  async getById(id: string) {
    const supabase = await createClient();
    return supabase.from("serie").select("*").eq("id_serie", id).single();
  },
  async create(data: TablesInsert<"serie">) {
    const supabase = await createClient();
    return supabase.from("serie").insert(data).select().single();
  },
  async update(id: string, data: TablesUpdate<"serie">) {
    const supabase = await createClient();
    return supabase.from("serie").update(data).eq("id_serie", id).select().single();
  },
  async delete(id: string) {
    const supabase = await createClient();
    return supabase.from("serie").delete().eq("id_serie", id).select().single();
  },
};
