// Rapprochement d'un article avec le catalogue de Valo.Data, et lecture de ses prix (fonctions pures).
// Règle : au moindre doute, pas d'article. Mieux vaut aucun prix que le prix d'une autre carte.
import { z } from "zod";

const prixValoSchema = z.object({
  source: z.string(),
  metric: z.string(),
  amount: z.number().nullable(),
  currency: z.string(),
  variant: z.string().nullable(),
  market_language: z.string().nullable(),
  observed_at: z.string().nullable(),
  status: z.string(),
  sales_count: z.number().nullish(),
});
export type PrixValo = z.output<typeof prixValoSchema>;

export const cartesValoSchema = z.object({
  items: z.array(z.object({ card_id: z.number(), name: z.string(), number: z.string().nullable() })),
});
export const scellesValoSchema = z.object({
  items: z.array(z.object({ sealed_id: z.number(), name: z.string(), product_type: z.string().nullable() })),
});
export const lotValoSchema = z.object({
  items: z.array(z.object({ id: z.string(), status: z.string(), prices: z.array(prixValoSchema).nullish() })),
});
export const usageValoSchema = z.object({
  period_start: z.string(),
  period_end: z.string(),
  credits_remaining: z.number(),
  catalog_items_included: z.number().nullable(),
  catalog_items_used: z.number().nullable(),
  daily: z.array(z.object({ date: z.string(), requests: z.number() })),
});

type CarteValo = z.output<typeof cartesValoSchema>["items"][number];
type ScelleValo = z.output<typeof scellesValoSchema>["items"][number];

function mots(texte: string): string[] {
  return texte
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " et ")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

// « 001 », « 001/191 » -> « 1 » ; « TG05 » -> « TG05 » ; promos « DP37 », « SWSH050 » -> « 37 », « 50 ».
export function numeroValo(numero: string): string {
  return numero
    .split("/")[0]
    .trim()
    .toUpperCase()
    .replace(/^(DP|HGSS|BW|XY|SM|SWSH)(?=\d)/, "")
    .replace(/^0+(?=\d)/, "");
}

const memeMots = (a: string, b: string) => {
  const [x, y] = [mots(a).sort().join(" "), mots(b).sort().join(" ")];
  return x === y;
};

// Recherche par numéro : même numéro, et au moins un vrai mot du nom en commun.
export function carteParNumero(cartes: CarteValo[], nom: string, numero: string): CarteValo | null {
  const siens = new Set(mots(nom));
  const trouvees = cartes.filter(
    (c) => c.number !== null && numeroValo(c.number) === numeroValo(numero) && mots(c.name).some((m) => (m.length >= 3 || siens.size === 1) && siens.has(m))
  );
  return trouvees.length === 1 ? trouvees[0] : null;
}

// Cartes d'un sous-set (Collection Classique) : elles gardent chez Valo.Data leur numéro d'origine (« BS 4 »),
// différent du nôtre. Même nom exactement, un numéro d'origine, et une seule possibilité.
export function carteParNom(cartes: CarteValo[], nom: string): CarteValo | null {
  const trouvees = cartes.filter((c) => c.number !== null && !/^\d+$/.test(c.number.trim()) && memeMots(c.name, nom));
  return trouvees.length === 1 ? trouvees[0] : null;
}

// Mots qui ne distinguent pas un scellé d'un autre.
const MOTS_VIDES = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "et", "a", "coffret", "collection", "pokemon", "version", "internationale"]);

// Scellé : tous nos mots doivent s'y trouver ; on garde le nom le plus court, s'il est seul.
export function scelleParNom(scelles: ScelleValo[], nom: string, extension: string): ScelleValo | null {
  const deSerie = new Set(mots(extension));
  const utiles = (texte: string) => mots(texte).filter((m) => !MOTS_VIDES.has(m) && !deSerie.has(m));
  const voulus = utiles(nom);
  // Rien ne le distingue (« Coffret X ») : impossible de choisir.
  if (voulus.length === 0) return null;
  const candidats = scelles
    .map((s) => ({ s, mots: utiles(s.name) }))
    .filter((c) => voulus.every((m) => c.mots.includes(m)))
    .sort((a, b) => a.mots.length - b.mots.length);
  if (candidats.length === 0 || candidats[0].mots.length === candidats[1]?.mots.length) return null;
  return candidats[0].s;
}

// Mots partagés par trop de produits d'une même extension : cherchés seulement s'il n'y a rien de mieux.
const MOTS_COURANTS = new Set(["pokebox", "mini", "tin", "figurine", "ex", "gx", "vmax", "vstar"]);

// Mot à chercher pour un scellé : le plus long de ceux qui le distinguent (« Nymphali »), avec ses accents, car la
// recherche de Valo.Data en tient compte. null si rien ne le distingue.
export function motCherche(nom: string, extension: string): string | null {
  const deSerie = new Set(mots(extension));
  const utiles = nom
    .split(/[^\p{L}\p{N}]+/u)
    .map((brut) => ({ brut, simple: mots(brut).join("") }))
    .filter(({ simple }) => simple.length >= 2 && !MOTS_VIDES.has(simple) && !deSerie.has(simple))
    .sort(
      (a, b) =>
        Number(MOTS_COURANTS.has(a.simple)) - Number(MOTS_COURANTS.has(b.simple)) || b.simple.length - a.simple.length
    );
  return utiles[0]?.brut ?? null;
}

// Type de produit chez Valo.Data, quand le nôtre a un équivalent exact.
// Pokébox et Mini Tin sont des coffrets chez nous : leur nom les distingue.
export function typeValo(type: string, sousType: string | null, nom: string): string | null {
  if (type === "Booster") return "booster";
  const debut = mots(nom).join(" ");
  if (debut.startsWith("pokebox ")) return "tin";
  if (debut.startsWith("mini tin ")) return "mini-tin";
  return { ETB: "etb", Display: "display", Bundle: "bundle" }[sousType ?? ""] ?? null;
}

const VENTES_MINIMUM = 3;
// Annonce fantaisiste : la seule carte française en vente est parfois affichée à un prix sans rapport (2 000 € pour une
// carte à 120 €). Au-delà de 4 fois la tendance, elle n'est pas retenue. Sous 20 €, un tel écart est courant et sans effet.
const ECART_MAXIMUM = 4;
const ECART_IGNORE_SOUS = 20;

// Les trois prix affichés, tirés de tous ceux d'un article.
export function lirePrix(prix: PrixValo[]) {
  const variante = prix.some((p) => p.variant === "default") ? "default" : prix[0]?.variant;
  const chercher = (source: string, metric: string, marche: string) =>
    prix.find(
      (p) =>
        p.source === source &&
        p.metric === metric &&
        p.market_language === marche &&
        p.variant === variante &&
        p.status === "available" &&
        p.currency === "EUR" &&
        p.amount !== null &&
        p.amount > 0
    );
  const tendance = chercher("cardmarket", "trend", "global");
  const annonce = chercher("cardmarket", "low", "fr");
  const fantaisiste = Boolean(
    annonce && tendance && annonce.amount! > ECART_IGNORE_SOUS && annonce.amount! > ECART_MAXIMUM * tendance.amount!
  );
  const fr = fantaisiste ? undefined : annonce;
  const ebay = chercher("ebay", "sold_median_raw", "fr");
  return {
    ...(fr ? { prix_fr: fr.amount, prix_fr_date: fr.observed_at } : {}),
    ...(tendance ? { tendance: tendance.amount, tendance_date: tendance.observed_at } : {}),
    ...(ebay && (ebay.sales_count ?? 0) >= VENTES_MINIMUM
      ? { ebay_fr: ebay.amount, ebay_fr_date: ebay.observed_at, ebay_fr_ventes: ebay.sales_count ?? null }
      : {}),
  };
}
