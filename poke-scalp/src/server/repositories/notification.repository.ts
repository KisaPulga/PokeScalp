import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Appareil, Cles } from "@/schemas/notification.schema";
import { sansSession } from "./sans-session";

export const notificationRepository = {
  async enregistrerAppareil({ endpoint, p256dh, auth }: Appareil) {
    const supabase = await createClient();
    return supabase.rpc("enregistrer_appareil", { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth });
  },

  async retirerAppareil(endpoint: string) {
    const supabase = await createClient();
    return supabase.rpc("retirer_appareil", { p_endpoint: endpoint });
  },

  async cles(jeton: string, nouvelles?: Cles) {
    return sansSession().rpc("cles_notifications", {
      p_jeton: jeton,
      ...(nouvelles && { p_publique: nouvelles.publique, p_privee: nouvelles.privee }),
    });
  },

  async prixAtteints(jeton: string) {
    return sansSession().rpc("prix_atteints", { p_jeton: jeton });
  },

  async demandesAAnnoncer(jeton: string, destinataire?: string) {
    return sansSession().rpc("demandes_a_annoncer", { p_jeton: jeton, p_destinataire: destinataire });
  },

  async demandesAnnoncees(jeton: string, destinataire: string, demandeurs: string[]) {
    return sansSession().rpc("demandes_annoncees", { p_jeton: jeton, p_destinataire: destinataire, p_demandeurs: demandeurs });
  },

  async envoyees(jeton: string, ids: string[], perimes: string[]) {
    return sansSession().rpc("notifications_envoyees", { p_jeton: jeton, p_ids: ids, p_perimes: perimes });
  },
};
