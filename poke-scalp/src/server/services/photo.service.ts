import "server-only";
import { cacheLife } from "next/cache";
import { z } from "zod";
import type { GenrePhoto, PhotoCatalogue } from "@/lib/photo";
import { BusinessError } from "../error";
import { catalogueService } from "./catalogue.service";

// Catalogues publics de photos, gardés en cache quelques jours (ils changent rarement) :
// - TCGdex : les cartes de chaque extension, en français (en anglais si l'image française manque) ;
// - TCGplayer (via tcgcsv.com) : les produits scellés, et les cartes des extensions absentes de TCGdex.

const carteTcgdexSchema = z.object({ id: z.string(), localId: z.string(), name: z.string(), image: z.string().optional() });
const setTcgdexSchema = z.object({ cards: z.array(carteTcgdexSchema) });

const produitTcgplayerSchema = z.object({
  productId: z.number(),
  name: z.string(),
  imageUrl: z.string().optional(),
  extendedData: z.array(z.object({ name: z.string(), value: z.coerce.string() })).optional(),
});
const groupeTcgplayerSchema = z.object({ results: z.array(produitTcgplayerSchema) });

type CarteTcgdex = z.infer<typeof carteTcgdexSchema>;
type ProduitTcgplayer = { id: string; nom: string; numero: string | null; url: string };

async function lireJson(url: string): Promise<unknown> {
  // tcgcsv.com refuse les requêtes sans User-Agent.
  const res = await fetch(url, { headers: { "User-Agent": "PokeScalp/1.0" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${url} : ${res.status}`);
  return res.json();
}

async function cartesTcgdex(langue: "fr" | "en", idSet: string): Promise<CarteTcgdex[]> {
  "use cache";
  cacheLife("days");
  const data = setTcgdexSchema.parse(await lireJson(`https://api.tcgdex.net/v2/${langue}/sets/${encodeURIComponent(idSet)}`));
  return data.cards;
}

async function produitsTcgplayer(idGroupe: number): Promise<ProduitTcgplayer[]> {
  "use cache";
  cacheLife("days");
  const data = groupeTcgplayerSchema.parse(await lireJson(`https://tcgcsv.com/tcgplayer/3/${idGroupe}/products`));
  return data.results
    .filter((p) => p.imageUrl)
    .map((p) => ({
      id: String(p.productId),
      nom: p.name,
      numero: p.extendedData?.find((e) => e.name === "Number")?.value ?? null,
      url: `https://tcgplayer-cdn.tcgplayer.com/product/${p.productId}_400w.jpg`,
    }));
}

// Une source indisponible ne bloque pas les autres.
async function ouVide<T>(promesse: Promise<T[]>): Promise<T[]> {
  try {
    return await promesse;
  } catch (e) {
    console.error("Catalogue de photos indisponible", e);
    return [];
  }
}

// Les codes à gratter et les cartons de revendeur ne sont pas des articles qu'on achète en boutique.
const SCELLE_EXCLU = /^Code Card|\bCase\b/i;

async function photosCartes(idTcgdex: string | null, idGroupe: number | null): Promise<PhotoCatalogue[]> {
  if (idTcgdex) {
    const [fr, en] = await Promise.all([ouVide(cartesTcgdex("fr", idTcgdex)), ouVide(cartesTcgdex("en", idTcgdex))]);
    const imageEn = new Map(en.map((c) => [c.localId, c.image]));
    const photos = (fr.length > 0 ? fr : en).flatMap((c) => {
      const image = c.image ?? imageEn.get(c.localId);
      return image ? [{ id: c.id, nom: c.name, numero: c.localId, url: `${image}/low.webp` }] : [];
    });
    if (photos.length > 0) return photos;
  }
  if (!idGroupe) return [];
  const produits = await ouVide(produitsTcgplayer(idGroupe));
  const cartes = produits.filter((p) => p.numero !== null);
  // Extension sans cartes numérotées (ex. decks Mon premier combat) : tous ses produits.
  return cartes.length > 0 ? cartes : produits;
}

async function photosScelles(idGroupe: number | null): Promise<PhotoCatalogue[]> {
  if (!idGroupe) return [];
  return (await ouVide(produitsTcgplayer(idGroupe))).filter((p) => p.numero === null && !SCELLE_EXCLU.test(p.nom));
}

export const photoService = {
  async catalogue(idSerie: string, genre: GenrePhoto): Promise<PhotoCatalogue[]> {
    const serie = await catalogueService.getSerie(idSerie);
    if (!serie) throw new BusinessError("Série introuvable");
    return genre === "carte"
      ? photosCartes(serie.tcgdex_id, serie.tcgplayer_group_id)
      : photosScelles(serie.tcgplayer_group_id);
  },
};
