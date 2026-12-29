import "server-only";
import { z } from "zod";
import type { Langue } from "@/lib/langue";
import type { PhotoCatalogue } from "@/lib/photo";
import { numeroValo } from "@/lib/valo";

// Tendance Cardmarket d'une carte (toutes langues), donnée par TCGdex : gratuit, sans limite de nombre.

const carteTcgdexSchema = z.object({
  name: z.string(),
  pricing: z
    .object({
      cardmarket: z
        .object({ updated: z.string(), unit: z.string(), trend: z.number().nullish(), "trend-holo": z.number().nullish() })
        .nullish(),
    })
    .nullish(),
});
const setJaponaisSchema = z.object({ id: z.string(), cards: z.array(z.object({ id: z.string(), localId: z.string() })) });

async function lireTcgdex(chemin: string): Promise<unknown | null> {
  try {
    const res = await fetch(`https://api.tcgdex.net/v2/${chemin}`, { signal: AbortSignal.timeout(10_000) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

// Extensions japonaises déjà lues, le temps d'un relevé ou d'un scan.
export type SetsJaponais = Map<string, Promise<unknown | null>>;

// Identifiant TCGdex d'une carte japonaise : même code d'extension et même numéro.
async function idJaponais(code: string | null | undefined, carte: PhotoCatalogue, sets: SetsJaponais) {
  if (!code || !carte.numero) return null;
  if (!sets.has(code)) sets.set(code, lireTcgdex(`ja/sets/${encodeURIComponent(code)}`));
  const set = setJaponaisSchema.safeParse(await sets.get(code));
  const numero = numeroValo(carte.numero);
  return (set.success && set.data.cards.find((c) => numeroValo(c.localId) === numero)?.id) || null;
}

export const tendanceService = {
  // code : celui de l'extension de la carte.
  async idTcgdex(carte: PhotoCatalogue, langue: Langue, code: string | null | undefined, sets: SetsJaponais): Promise<string | null> {
    if (langue === "ja") return idJaponais(code, carte, sets);
    // Une carte venue de TCGplayer (extension absente de TCGdex) n'a qu'un numéro.
    return carte.id.includes("-") ? carte.id : null;
  },

  // null : carte introuvable ou service en panne ; prix null : carte connue, mais sans prix.
  async lire(id: string, langue: Langue): Promise<{ nom: string; prix: number | null; date: string | null } | null> {
    const lue = carteTcgdexSchema.safeParse(await lireTcgdex(`${langue}/cards/${encodeURIComponent(id)}`));
    if (!lue.success) return null;
    const cm = lue.data.pricing?.cardmarket;
    const prix = cm?.unit === "EUR" ? cm.trend || cm["trend-holo"] || null : null;
    return { nom: lue.data.name, prix, date: prix ? cm!.updated.slice(0, 10) : null };
  },
};
