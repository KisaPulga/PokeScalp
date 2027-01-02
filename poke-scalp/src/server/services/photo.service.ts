import "server-only";
import { cacheLife } from "next/cache";
import { z } from "zod";
import { nomFrancais } from "../noms-pokemon";
import type { Langue } from "@/lib/langue";
import { imagesTcgplayer } from "@/lib/images-cartes";
import { type GenrePhoto, type PhotoCatalogue, separerCartesLettres } from "@/lib/photo";
import { nomRarete } from "@/lib/rarete";
import type { NumeroCarte } from "@/lib/selection";
import { numeroCourt, trouverCarte } from "@/lib/set";
import { BusinessError } from "../error";
import { catalogueService } from "./catalogue.service";

// Catalogues publics de photos, gardés en cache quelques jours (ils changent rarement) :
// - TCGdex : les cartes de chaque extension, en français (en anglais si l'image française manque) ;
// - TCGplayer (via tcgcsv.com) : les produits scellés, les cartes des extensions absentes de TCGdex,
//   et tout le catalogue japonais (noms en anglais).

const carteTcgdexSchema = z.object({ id: z.string(), localId: z.string(), name: z.string(), image: z.string().optional() });
const setTcgdexSchema = z.object({
  name: z.string().optional(),
  cardCount: z.object({ official: z.number() }).optional(),
  cards: z.array(carteTcgdexSchema),
});

const produitTcgplayerSchema = z.object({
  productId: z.number(),
  name: z.string(),
  imageUrl: z.string().optional(),
  extendedData: z.array(z.object({ name: z.string(), value: z.coerce.string() })).optional(),
});
const groupeTcgplayerSchema = z.object({ results: z.array(produitTcgplayerSchema) });

type SetTcgdex = z.infer<typeof setTcgdexSchema>;
// carte : a des caractéristiques de carte (rareté, type...). Les vieilles cartes japonaises n'ont pas de numéro.
type ProduitTcgplayer = { id: string; nom: string; numero: string | null; carte: boolean; rarete?: string; url: string };

async function lireJson(url: string): Promise<unknown> {
  // tcgcsv.com refuse les requêtes sans User-Agent.
  const res = await fetch(url, { headers: { "User-Agent": "PokeScalp/1.0" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${url} : ${res.status}`);
  return res.json();
}

async function setTcgdex(langue: "fr" | "en", idSet: string): Promise<SetTcgdex> {
  "use cache";
  cacheLife("days");
  return setTcgdexSchema.parse(await lireJson(`https://api.tcgdex.net/v2/${langue}/sets/${encodeURIComponent(idSet)}`));
}

const setsTcgdexSchema = z.array(z.object({ id: z.string(), cardCount: z.object({ official: z.number() }) }));

async function listeTcgdex(): Promise<[string, number][]> {
  "use cache";
  cacheLife("days");
  return setsTcgdexSchema.parse(await lireJson("https://api.tcgdex.net/v2/fr/sets")).map((s) => [s.id, s.cardCount.official]);
}

// Nombre de cartes imprimé sur les cartes de chaque extension (le 128 de 117/128), sans les cartes secrètes.
export async function totauxTcgdex(): Promise<Map<string, number>> {
  return new Map(await ouVide(listeTcgdex(), []));
}

// Catalogues TCGplayer : Pokémon, et Pokémon Japon.
const TCGPLAYER_MONDE = 3;
const TCGPLAYER_JAPON = 85;

async function produitsTcgplayer(idGroupe: number, categorie = TCGPLAYER_MONDE): Promise<ProduitTcgplayer[]> {
  "use cache";
  cacheLife("days");
  const data = groupeTcgplayerSchema.parse(await lireJson(`https://tcgcsv.com/tcgplayer/${categorie}/${idGroupe}/products`));
  return data.results
    .filter((p) => p.imageUrl)
    .map((p) => {
      const rarete = nomRarete(p.extendedData?.find((e) => e.name === "Rarity")?.value);
      return {
        id: String(p.productId),
        nom: p.name,
        numero: p.extendedData?.find((e) => e.name === "Number")?.value ?? null,
        carte: (p.extendedData ?? []).some((e) => e.name !== "Description"),
        ...(rarete ? { rarete } : {}),
        url: `https://tcgplayer-cdn.tcgplayer.com/product/${p.productId}_400w.jpg`,
      };
    });
}

// Rareté de chaque numéro du set. Numéro partagé par des cartes de raretés différentes : on ne choisit pas (null).
function raretesParNumero(produits: ProduitTcgplayer[]): Map<string, string | null> {
  const raretes = new Map<string, string | null>();
  for (const { numero, rarete } of produits) {
    if (!numero || !rarete) continue;
    const cle = numeroCourt(numero);
    raretes.set(cle, (raretes.get(cle) ?? rarete) === rarete && raretes.get(cle) !== null ? rarete : null);
  }
  return raretes;
}

// Une source indisponible ne bloque pas les autres.
async function ouVide<T>(promesse: Promise<T>, vide: T): Promise<T> {
  try {
    return await promesse;
  } catch (e) {
    console.error("Catalogue de photos indisponible", e);
    return vide;
  }
}

const SET_VIDE: SetTcgdex = { cards: [] };

// Les codes à gratter et les cartons de revendeur ne sont pas des articles qu'on achète en boutique.
const SCELLE_EXCLU = /^Code Card|\bCase\b/i;

// Numéro écrit sur la carte. TCGplayer le donne souvent en entier ; sinon, le numéro et le total du set. Les promos et les énergies
// n'ont pas de total. Dans un sous-set, une réédition garde son numéro d'origine (Mew VMAX 114/264 dans la Collection
// Classique) : il ne peut venir que de TCGplayer.
function numeroImprime(numero: string, produit: string | null | undefined, set: SetTcgdex, sousSet: boolean): string | undefined {
  if (sousSet) return produit ?? undefined;
  if (produit?.includes("/") && numeroCourt(produit) === numeroCourt(numero)) return produit;
  const total = set.cardCount?.official;
  if (!total || !/^\d+$/.test(numero) || /promo|énergie/i.test(set.name ?? "")) return numero;
  return `${numero}/${String(total).padStart(numero.length, "0")}`;
}

// Cartes d'un set : TCGdex (noms français, image française sinon anglaise ; pour un article anglais, image anglaise
// et nom anglais en plus dans la recherche), et pour les cartes sans image
// la photo TCGplayer de même nom. Sans TCGdex : les cartes TCGplayer.
async function cartesDuSet(
  idTcgdex: string | null,
  idGroupe: number | null,
  langue: Langue,
  sousSet = false
): Promise<{ nom?: string; cartes: PhotoCatalogue[] }> {
  const produits = async () => (idGroupe ? await ouVide(produitsTcgplayer(idGroupe), []) : []);
  let nom: string | undefined;
  if (idTcgdex) {
    const [fr, en] = await Promise.all([ouVide(setTcgdex("fr", idTcgdex), SET_VIDE), ouVide(setTcgdex("en", idTcgdex), SET_VIDE)]);
    nom = fr.name ?? en.name;
    const anglaises = new Map(en.cards.map((c) => [c.localId, c]));
    const cartes = fr.cards.length > 0 ? fr.cards : en.cards;
    // Photo TCGplayer de chaque carte : sa photo si TCGdex n'en a pas, sinon une photo de secours
    // (TCGdex annonce parfois des images pas encore en ligne, ex. Mew R/G/B du 30ᵉ Anniversaire).
    const vendus = (await produits()).filter((p) => p.numero !== null);
    const numeros = new Map(vendus.map((p) => [p.url, p.numero]));
    const raretes = raretesParNumero(vendus);
    const parPhoto = new Map(vendus.map((p) => [p.url, p.rarete]));
    const set = fr.cards.length > 0 ? fr : en;
    const tcgplayer = imagesTcgplayer(
      cartes.map((c) => ({ nomAnglais: anglaises.get(c.localId)?.name ?? c.name, numero: c.localId })),
      vendus
    );
    const photos = cartes.flatMap((c, i): PhotoCatalogue[] => {
      const anglaise = anglaises.get(c.localId);
      const secours = tcgplayer[i];
      const image = langue === "en" ? (anglaise?.image ?? (secours ? undefined : c.image)) : (c.image ?? anglaise?.image);
      const url = image ? `${image}/low.webp` : secours;
      if (!url) return [];
      const alias = langue === "en" && anglaise && anglaise.name !== c.name ? { alias: anglaise.name } : {};
      const imprime = numeroImprime(c.localId, secours && numeros.get(secours), set, sousSet);
      const rarete = raretes.get(numeroCourt(c.localId)) ?? (secours ? parPhoto.get(secours) : undefined);
      return [{ id: c.id, nom: c.name, numero: c.localId, ...(imprime ? { imprime } : {}), ...(rarete ? { rarete } : {}), url, ...alias, ...(image && secours ? { secours } : {}) }];
    });
    if (photos.length > 0) return { nom, cartes: photos };
  }
  const tous = await produits();
  const numerotes = tous.filter((p) => p.numero !== null);
  // Extension sans cartes numérotées (ex. decks Mon premier combat) : tous ses produits.
  return { nom, cartes: numerotes.length > 0 ? numerotes : tous };
}

// Cartes de l'extension, puis celles de son sous-set (Collection Classique, Galerie de Dresseurs...).
async function photosCartes(serie: SerieCatalogue, langue: Langue): Promise<PhotoCatalogue[]> {
  const [principal, complement] = await Promise.all([
    cartesDuSet(serie.tcgdex_id, serie.tcgplayer_group_id, langue),
    serie.tcgdex_complement || serie.tcgplayer_complement
      ? cartesDuSet(serie.tcgdex_complement, serie.tcgplayer_complement, langue, true)
      : { nom: undefined, cartes: [] },
  ]);
  // « Collection Classique 30ᵉ Anniversaire » -> « Collection Classique ».
  const sousSet = complement.nom?.replace(serie.nom, "").trim() || "Cartes spéciales";
  // Cartes à lettres du set principal (Mew R/G/B) : à part, après le sous-set.
  const { numerotees, lettres } = separerCartesLettres(principal.cartes);
  return [...numerotees, ...complement.cartes.map((c) => ({ ...c, sous_set: sousSet })), ...lettres];
}

// « Charizard ex - 201/165 » -> « Charizard ex » (le numéro est affiché à part).
const NUMERO_DANS_NOM = /\s+-\s+[A-Z]*\d[\w-]*(\/[\w-]+)?(?=\s|$)/;
const rangNumero = (numero: string | null) => Number(numero?.match(/\d+/)?.[0] ?? Infinity);

// Cartes d'une extension japonaise, dans l'ordre des numéros. Leur nom est en anglais : le nom français du Pokémon
// sert aussi à la recherche.
async function photosCartesJaponaises(idGroupe: number | null): Promise<PhotoCatalogue[]> {
  if (!idGroupe) return [];
  return (await ouVide(produitsTcgplayer(idGroupe, TCGPLAYER_JAPON), []))
    .filter((p) => p.carte)
    .sort((a, b) => rangNumero(a.numero) - rangNumero(b.numero) || a.nom.localeCompare(b.nom))
    .map((p) => {
      const nom = p.nom.replace(NUMERO_DANS_NOM, "");
      const alias = nomFrancais(nom);
      return { id: p.id, nom, numero: p.numero, url: p.url, ...(p.rarete ? { rarete: p.rarete } : {}), ...(alias ? { alias } : {}) };
    });
}

async function photosScelles(idGroupe: number | null, categorie = TCGPLAYER_MONDE): Promise<PhotoCatalogue[]> {
  if (!idGroupe) return [];
  return (await ouVide(produitsTcgplayer(idGroupe, categorie), [])).filter((p) => (categorie === TCGPLAYER_JAPON ? !p.carte : p.numero === null) && !SCELLE_EXCLU.test(p.nom));
}

export type SerieCatalogue = Pick<
  NonNullable<Awaited<ReturnType<typeof catalogueService.getSerie>>>,
  "nom" | "japonaise" | "tcgdex_id" | "tcgplayer_group_id" | "tcgdex_complement" | "tcgplayer_complement"
>;

// Photo à enregistrer pour une carte : celle de TCGdex, ou celle de secours si TCGdex l'annonce sans l'avoir en ligne.
async function photoEnLigne({ url, secours }: PhotoCatalogue): Promise<string> {
  if (!secours) return url;
  const reponse = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5_000) }).catch(() => null);
  return reponse && !reponse.ok ? secours : url;
}

// Cartes d'une extension, sans lire la base (le relevé des prix n'a pas de session).
export function cartesDeSerie(serie: SerieCatalogue, langue: Langue): Promise<PhotoCatalogue[]> {
  return serie.japonaise ? photosCartesJaponaises(serie.tcgplayer_group_id) : photosCartes(serie, langue);
}

type CarteANumeroter = { id_serie: string; langue: Langue; nom_libre: string | null; image_catalogue: string | null };

export const photoService = {
  photoEnLigne,

  // Numéro écrit sur chaque carte, dans l'ordre reçu (null : carte non reconnue). Une lecture du catalogue par série et langue.
  async numeros(cartes: CarteANumeroter[]): Promise<(NumeroCarte | null)[]> {
    const catalogues = new Map(
      await Promise.all(
        [...Map.groupBy(cartes, (c) => `${c.id_serie}|${c.langue}`)].map(
          // Catalogue indisponible : l'annonce garde le nom tel quel.
          async ([cle, [c]]) => [cle, await photoService.catalogue(c.id_serie, "carte", c.langue).catch(() => [])] as const
        )
      )
    );
    return cartes.map((c) => {
      const carte = trouverCarte(c, catalogues.get(`${c.id_serie}|${c.langue}`) ?? []);
      // Sans TCGdex (cartes japonaises), le numéro du catalogue est déjà celui de la carte.
      const imprime = carte?.imprime ?? (carte?.numero?.includes("/") ? carte.numero : null);
      return carte?.numero && imprime ? { imprime, catalogue: carte.numero } : null;
    });
  },

  // langue : français ou anglais ; une extension japonaise n'a que des cartes japonaises.
  async catalogue(idSerie: string, genre: GenrePhoto, langue: Langue = "fr"): Promise<PhotoCatalogue[]> {
    const serie = await catalogueService.getSerie(idSerie);
    if (!serie) throw new BusinessError("Série introuvable");
    if (genre === "carte") return cartesDeSerie(serie, langue);
    return serie.japonaise
      ? photosScelles(serie.tcgplayer_group_id, TCGPLAYER_JAPON)
      : photosScelles(serie.tcgplayer_group_id);
  },
};
