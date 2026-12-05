import "server-only";
import { createClient } from "@/lib/supabase/server";

// Bucket privé des photos des utilisateurs : la RLS de Supabase Storage limite chacun à son dossier.
const BUCKET = "photos";

export const photoRepository = {
  async deposer(chemin: string, fichier: Blob, contentType: string) {
    const supabase = await createClient();
    return supabase.storage.from(BUCKET).upload(chemin, fichier, { contentType, upsert: false });
  },
  async liensSignes(chemins: string[], secondes: number) {
    const supabase = await createClient();
    return supabase.storage.from(BUCKET).createSignedUrls(chemins, secondes);
  },
  async supprimer(chemins: string[]) {
    const supabase = await createClient();
    return supabase.storage.from(BUCKET).remove(chemins);
  },
};
