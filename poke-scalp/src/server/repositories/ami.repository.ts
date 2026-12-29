import "server-only";
import { createClient } from "@/lib/supabase/server";
import { toutesLesLignes } from "./pagination";

export const amiRepository = {
  async liste() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) => supabase.rpc("mes_amis").range(from, to));
  },
  async duel(p_ami: string) {
    const supabase = await createClient();
    return supabase.rpc("duel", { p_ami });
  },
  async demander(p_id_user: string) {
    const supabase = await createClient();
    return supabase.rpc("demander_ami", { p_id_user });
  },
  async accepter(p_id_user: string) {
    const supabase = await createClient();
    return supabase.rpc("accepter_ami", { p_id_user });
  },
  async retirer(p_id_user: string) {
    const supabase = await createClient();
    return supabase.rpc("retirer_ami", { p_id_user });
  },
};
