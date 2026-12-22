import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";

// Supabase renvoie au plus 1000 lignes par requête : on lit page par page.
// La requête doit avoir un ordre stable (terminer par la clé primaire).
const TAILLE_PAGE = 1000;
const PAGES_ENSEMBLE = 3;

export async function toutesLesLignes<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>
): Promise<{ data: T[] | null; error: PostgrestError | null }> {
  const premiere = await page(0, TAILLE_PAGE - 1);
  if (premiere.error || !premiere.data || premiere.data.length < TAILLE_PAGE) return premiere;

  // Plus de 1000 lignes : les pages suivantes sont lues par groupes, en même temps.
  const lignes = premiere.data;
  for (let from = TAILLE_PAGE; ; from += PAGES_ENSEMBLE * TAILLE_PAGE) {
    const pages = await Promise.all(
      Array.from({ length: PAGES_ENSEMBLE }, (_, i) => page(from + i * TAILLE_PAGE, from + (i + 1) * TAILLE_PAGE - 1))
    );
    for (const { data, error } of pages) {
      if (error) return { data: null, error };
      lignes.push(...(data ?? []));
      if (!data || data.length < TAILLE_PAGE) return { data: lignes, error: null };
    }
  }
}
