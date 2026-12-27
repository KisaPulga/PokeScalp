import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

// Relevé des prix et notifications : pas de session, c'est le jeton qui autorise.
export function sansSession() {
  const { url, key } = getSupabaseEnv();
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
