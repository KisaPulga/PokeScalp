import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";

// Supabase renvoie au plus 1000 lignes par requête : on lit page par page.
// La requête doit avoir un ordre stable (terminer par la clé primaire).
const TAILLE_PAGE = 1000;

export async function toutesLesLignes<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>
): Promise<{ data: T[] | null; error: PostgrestError | null }> {
  const lignes: T[] = [];
  for (let from = 0; ; from += TAILLE_PAGE) {
    const { data, error } = await page(from, from + TAILLE_PAGE - 1);
    if (error) return { data: null, error };
    lignes.push(...(data ?? []));
    if (!data || data.length < TAILLE_PAGE) return { data: lignes, error: null };
  }
}
