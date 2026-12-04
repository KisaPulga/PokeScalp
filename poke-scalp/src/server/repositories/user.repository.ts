import "server-only";
import { createClient } from "@/lib/supabase/server";

export const userRepository = {
  async getCurrentUser() {
    const supabase = await createClient();
    // getUser() vérifie la session auprès de Supabase (plus sûr que getSession()).
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user;
  },
  async getProfil(idUser: string) {
    const supabase = await createClient();
    return supabase
      .from("profil")
      .select("id_user, pseudo, is_admin, masquer_investissement")
      .eq("id_user", idUser)
      .single();
  },
};
