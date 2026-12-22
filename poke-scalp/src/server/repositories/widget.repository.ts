import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient, getSupabaseEnv } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

export const widgetRepository = {
  // La RLS ne montre que le jeton de l'utilisateur connecté (jamais son empreinte).
  async getJeton() {
    const supabase = await createClient();
    return supabase.from("jeton_widget").select("created_at").maybeSingle();
  },

  async creerJeton() {
    const supabase = await createClient();
    return supabase.rpc("creer_jeton_widget");
  },

  async supprimerJeton() {
    const supabase = await createClient();
    return supabase.rpc("supprimer_jeton_widget");
  },

  // Appel sans session (le widget n'a pas de cookies) : c'est le jeton qui identifie l'utilisateur.
  async getStats(jeton: string) {
    const { url, key } = getSupabaseEnv();
    const supabase = createSupabaseClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    return supabase.rpc("widget_stats", { p_jeton: jeton });
  },
};
