import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient, getSupabaseEnv } from "@/lib/supabase/server";
import type { Database, Json } from "@/types/database.types";
import { toutesLesLignes } from "./pagination";

// Relevé des prix : pas de session, c'est le jeton qui autorise.
function sansSession() {
  const { url, key } = getSupabaseEnv();
  return createSupabaseClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export const coteRepository = {
  async mesCotes() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) => supabase.rpc("mes_cotes").range(from, to));
  },

  async valeurCollection() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) => supabase.rpc("valeur_collection").range(from, to));
  },

  // Une estimation par jour : la même journée, la nouvelle remplace l'ancienne.
  async estimer(id_operation: string, valeur: number, jour: string) {
    const supabase = await createClient();
    return supabase.from("estimation").upsert({ id_operation, valeur, jour });
  },

  async prixVises() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) =>
      supabase.from("prix_vise").select("id_operation, valeur").order("id_operation").range(from, to)
    );
  },

  async viser(ids: string[], valeur: number | null) {
    const supabase = await createClient();
    if (valeur === null) return supabase.from("prix_vise").delete().in("id_operation", ids);
    return supabase.from("prix_vise").upsert(ids.map((id_operation) => ({ id_operation, valeur })));
  },

  async etat() {
    const supabase = await createClient();
    return supabase.rpc("etat_cotes");
  },

  async creerJeton() {
    const supabase = await createClient();
    return supabase.rpc("creer_jeton_cotes");
  },

  async articles(jeton: string) {
    return sansSession().rpc("articles_a_coter", { p_jeton: jeton });
  },

  async enregistrer(jeton: string, cotes: Json) {
    return sansSession().rpc("enregistrer_cotes", { p_jeton: jeton, p_cotes: cotes });
  },
};
