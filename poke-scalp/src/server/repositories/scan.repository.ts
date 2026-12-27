import "server-only";
import { createClient } from "@/lib/supabase/server";

export const scanRepository = {
  async restants() {
    const supabase = await createClient();
    return supabase.rpc("scans_restants");
  },
  async utiliser() {
    const supabase = await createClient();
    return supabase.rpc("utiliser_scan");
  },
};
