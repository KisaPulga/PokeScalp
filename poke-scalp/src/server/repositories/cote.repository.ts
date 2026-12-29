import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import { toutesLesLignes } from "./pagination";
import { sansSession } from "./sans-session";

export const coteRepository = {
  async mesCotes() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) => supabase.rpc("mes_cotes").range(from, to));
  },

  async valeurCollection() {
    const supabase = await createClient();
    return toutesLesLignes((from, to) => supabase.rpc("valeur_collection").range(from, to));
  },

  // Une estimation par jour : la même journée, la nouvelle remplace l'ancienne. null : elles sont toutes effacées.
  async estimer(id_operation: string, valeur: number | null, jour: string) {
    const supabase = await createClient();
    if (valeur === null) return supabase.from("estimation").delete().eq("id_operation", id_operation);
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
