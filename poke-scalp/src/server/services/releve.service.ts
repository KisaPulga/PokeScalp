import "server-only";
import { z } from "zod";
import type { PhotoCatalogue } from "@/lib/photo";
import { trouverCarte } from "@/lib/set";
import {
  carteParNom,
  carteParNumero,
  cartesValoSchema,
  lirePrix,
  lotValoSchema,
  numeroValo,
  scelleParNom,
  scellesValoSchema,
  typeValo,
  usageValoSchema,
} from "@/lib/valo";
import { type ArticleACoter, articlesACoterSchema } from "@/schemas/cote.schema";
import type { Json } from "@/types/database.types";
import { throwIfDbError } from "../error";
import { coteRepository } from "../repositories/cote.repository";
import { cartesDeSerie } from "./photo.service";

// Relevé des prix du marché, lancé par /api/cotes (tous les matins) ou par un admin. Tout est gratuit, donc compté :
// - TCGdex (toutes les cartes) : la tendance toutes langues, sans limite de nombre ;
// - Valo.Data (articles français) : 250 articles différents par mois, 500 crédits par mois, 100 requêtes par jour et
//   10 par minute. Un article déjà connu se relit par lots de 100 pour 1 crédit ; en chercher un nouveau en coûte 1.
// Les articles les plus importants passent d'abord : les scellés (ils n'ont pas d'autre source), puis les cartes affichées
// dans le stock, puis celles gardées seulement pour le Set, à chaque fois de la plus chère à la moins chère. Les cartes à
// quelques centimes n'y passent pas : la tendance suffit. Le prix retenu est choisi par la base, voir prix_retenu().
// Chaque passage reprend où le précédent s'est arrêté.

const VALO = "https://api.valotcg.com";
// Un relevé de moins de 12 h n'est pas refait.
const FRAICHEUR_MS = 12 * 3_600_000;
// Article introuvable chez Valo.Data : nouvel essai au bout d'une semaine.
const NOUVEL_ESSAI_MS = 7 * 86_400_000;
// Un peu plus que 60 s / 10 requêtes.
const PAUSE_VALO_MS = 6_200;
const REQUETES_PAR_JOUR = 95;
const TAILLE_LOT = 100;
// Places gardées dans le mois pour les prochains achats : les cartes du Set ne les prennent pas.
const PLACES_RESERVEES = 40;
// Sous cette tendance, une carte n'est pas cherchée chez Valo.Data (même seuil dans prix_retenu()).
const TENDANCE_MINIMUM = 1;

type CoteAEcrire = { cle: string } & Record<string, Json | undefined>;
type Bilan = { articles: number; tendances: number; prix_fr: number; nouveaux: number; reste_a_chercher: number };

const age = (date: string | null) => (date ? Date.now() - Date.parse(date) : Infinity);
const attendre = (ms: number) => new Promise((ok) => setTimeout(ok, Math.max(0, ms)));

// Exécute les tâches quelques-unes à la fois.
async function parGroupes<T>(liste: T[], ensemble: number, faire: (element: T) => Promise<void>): Promise<void> {
  const file = [...liste];
  await Promise.all(
    Array.from({ length: ensemble }, async () => {
      for (let e = file.shift(); e !== undefined; e = file.shift()) await faire(e);
    })
  );
}

// ---------- TCGdex ----------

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

// Identifiant TCGdex d'une carte japonaise : même code d'extension et même numéro.
async function idJaponais(article: ArticleACoter, carte: PhotoCatalogue, sets: Map<string, Promise<unknown | null>>) {
  const code = article.serie?.code;
  if (!code || !carte.numero) return null;
  if (!sets.has(code)) sets.set(code, lireTcgdex(`ja/sets/${encodeURIComponent(code)}`));
  const set = setJaponaisSchema.safeParse(await sets.get(code));
  const numero = numeroValo(carte.numero);
  return (set.success && set.data.cards.find((c) => numeroValo(c.localId) === numero)?.id) || null;
}

// Carte du catalogue de l'app correspondant à chaque article (cle -> carte), une seule lecture par extension et langue.
async function reconnaitre(articles: ArticleACoter[]): Promise<Map<string, PhotoCatalogue>> {
  const groupes = new Map<string, ArticleACoter[]>();
  for (const a of articles) {
    if (a.type !== "Carte" || !a.serie) continue;
    const cle = `${a.serie.id_serie}|${a.langue}`;
    groupes.set(cle, [...(groupes.get(cle) ?? []), a]);
  }
  const trouvees = new Map<string, PhotoCatalogue>();
  await parGroupes([...groupes.values()], 4, async (groupe) => {
    const cartes = await cartesDeSerie(groupe[0].serie!, groupe[0].langue);
    for (const a of groupe) {
      const carte = trouverCarte({ nom_libre: a.nom, image_catalogue: a.image }, cartes);
      if (carte) trouvees.set(a.cle, carte);
    }
  });
  return trouvees;
}

async function releverTcgdex(articles: ArticleACoter[], cartes: Map<string, PhotoCatalogue>): Promise<CoteAEcrire[]> {
  const cotes: CoteAEcrire[] = [];
  const sets = new Map<string, Promise<unknown | null>>();
  await parGroupes(
    articles.filter((a) => a.type === "Carte" && age(a.tcgdex_releve_le) > FRAICHEUR_MS),
    8,
    async (a) => {
      const carte = cartes.get(a.cle);
      const id =
        a.id_tcgdex ??
        (!carte
          ? null
          : a.langue === "ja"
            ? await idJaponais(a, carte, sets)
            : // Une carte venue de TCGplayer (extension absente de TCGdex) n'a qu'un numéro.
              carte.id.includes("-")
              ? carte.id
              : null);
      if (!id) return;
      const lue = carteTcgdexSchema.safeParse(await lireTcgdex(`${a.langue}/cards/${encodeURIComponent(id)}`));
      if (!lue.success) return;
      const cm = lue.data.pricing?.cardmarket;
      const tendance = cm?.unit === "EUR" ? cm.trend || cm["trend-holo"] || null : null;
      cotes.push({
        cle: a.cle,
        id_tcgdex: id,
        nom_trouve: lue.data.name,
        tcgdex_releve_le: new Date().toISOString(),
        ...(tendance ? { tendance, tendance_date: cm!.updated.slice(0, 10) } : {}),
      });
    }
  );
  return cotes;
}

// ---------- Valo.Data ----------

class ErreurValo extends Error {
  constructor(
    chemin: string,
    readonly status: number
  ) {
    super(`Valo.Data ${chemin.split("?")[0]} : ${status}`);
  }
  // Clé refusée, ou limite de l'offre atteinte : inutile d'insister.
  get bloquante() {
    return [401, 402, 403, 429].includes(this.status);
  }
}

// Une requête à la fois, espacées pour respecter la limite par minute.
function clientValo(cle: string) {
  let prochaine = 0;
  let faites = 0;
  return {
    get faites() {
      return faites;
    },
    async lire(chemin: string, corps?: object): Promise<unknown> {
      await attendre(prochaine - Date.now());
      prochaine = Date.now() + PAUSE_VALO_MS;
      faites += 1;
      const res = await fetch(`${VALO}${chemin}`, {
        method: corps ? "POST" : "GET",
        headers: { Authorization: `Bearer ${cle}`, ...(corps ? { "Content-Type": "application/json" } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
      if (!res.ok) throw new ErreurValo(chemin, res.status);
      return res.json();
    },
  };
}
type ClientValo = ReturnType<typeof clientValo>;

const recherche = (genre: "cards" | "sealed", params: Record<string, string | number | null>) =>
  `/data/v1/${genre}?${new URLSearchParams(
    Object.entries({ game: "pokemon", language: "fr", ...params }).flatMap(([k, v]) => (v === null ? [] : [[k, String(v)]]))
  )}`;

// Cherche un article : son identifiant et son nom chez Valo.Data, ou null au moindre doute.
async function chercherValo(
  valo: ClientValo,
  a: ArticleACoter,
  carte: PhotoCatalogue | undefined
): Promise<{ id: string; nom: string } | null> {
  const edition = a.serie!.valo_id!;
  if (a.type !== "Carte") {
    const type = typeValo(a.type, a.sous_type);
    const { items } = scellesValoSchema.parse(
      await valo.lire(recherche("sealed", { edition_id: edition, product_type: type, page_size: type ? 5 : 30 }))
    );
    const trouve = scelleParNom(items, a.produit, a.serie!.nom);
    return trouve && { id: `sealed:${trouve.sealed_id}`, nom: trouve.name };
  }
  if (!carte?.numero) return null;
  // Les cartes d'un sous-set numérotées comme les autres (Collection Classique) ont un autre numéro là-bas.
  const parNom = carte.sous_set !== undefined && /^\d+$/.test(carte.numero);
  const { items } = cartesValoSchema.parse(
    await valo.lire(
      recherche("cards", { edition_id: edition, q: parNom ? carte.nom.replace(/ et /g, " & ") : numeroValo(carte.numero), page_size: parNom ? 10 : 4 })
    )
  );
  const trouve = parNom ? carteParNom(items, carte.nom) : carteParNumero(items, carte.nom, carte.numero);
  return trouve && { id: String(trouve.card_id), nom: trouve.name };
}

async function releverValo(
  valo: ClientValo,
  articles: ArticleACoter[],
  cartes: Map<string, PhotoCatalogue>,
  finMs: number,
  enregistrer: (cotes: CoteAEcrire[]) => Promise<void>
): Promise<{ prix: number; nouveaux: number; reste: number }> {
  const usage = usageValoSchema.parse(await valo.lire("/developer/v1/usage"));
  const debutPeriode = Date.parse(usage.period_start);
  let places = (usage.catalog_items_included ?? Infinity) - (usage.catalog_items_used ?? 0);
  const jour = new Date().toISOString().slice(0, 10);
  const dejaFaites = usage.daily.find((d) => d.date === jour)?.requests ?? 0;
  const requetesRestantes = () => REQUETES_PAR_JOUR - dejaFaites - valo.faites;
  // Crédits gardés pour relire les prix connus jusqu'à la fin du mois.
  const joursRestants = Math.max(1, Math.ceil((Date.parse(usage.period_end) - Date.now()) / 86_400_000));
  let creditsLibres = usage.credits_remaining - joursRestants * 3;

  const francais = articles
    .filter((a) => a.langue === "fr" && (a.type !== "Carte" || a.tendance === null || a.tendance >= TENDANCE_MINIMUM))
    .sort(
      (a, b) =>
        Number(b.type !== "Carte") - Number(a.type !== "Carte") ||
        Number(b.affiche) - Number(a.affiche) ||
        // Une carte de booster est notée à 0 € : sa tendance dit ce qu'elle vaut.
        Math.max(b.prix_achat, b.tendance ?? 0) - Math.max(a.prix_achat, a.tendance ?? 0)
    );

  let prix = 0;
  const lire = async (lot: { cle: string; id: string }[]) => {
    for (let i = 0; i < lot.length && requetesRestantes() > 0; i += TAILLE_LOT) {
      const groupe = lot.slice(i, i + TAILLE_LOT);
      const ids = [...new Set(groupe.map((a) => a.id))];
      const { items } = lotValoSchema.parse(await valo.lire("/data/v1/cards/batch", { ids }));
      const parId = new Map(items.filter((x) => x.status === "ok").map((x) => [x.id, lirePrix(x.prices ?? [])]));
      await enregistrer(
        groupe.flatMap(({ cle, id }) => {
          const lus = parId.get(id);
          if (!lus) return [];
          if (lus.prix_fr) prix += 1;
          return [{ cle, ...lus, valo_releve_le: new Date().toISOString() }];
        })
      );
    }
  };

  // 1. Articles déjà connus : ceux déjà lus ce mois-ci ne prennent pas de nouvelle place.
  const connus: { cle: string; id: string }[] = [];
  const vus = new Set(francais.filter((a) => a.id_valo && Date.parse(a.valo_releve_le ?? "") >= debutPeriode).map((a) => a.id_valo!));
  for (const a of francais) {
    if (!a.id_valo || age(a.valo_releve_le) < FRAICHEUR_MS) continue;
    if (!vus.has(a.id_valo)) {
      if (places <= 0) continue;
      places -= 1;
      vus.add(a.id_valo);
    }
    connus.push({ cle: a.cle, id: a.id_valo });
  }
  await lire(connus);

  // 2. Nouveaux articles, tant qu'il reste du temps, des requêtes, des crédits et des places.
  const aChercher = francais.filter(
    (a) =>
      !a.id_valo &&
      a.serie?.valo_id &&
      age(a.valo_cherche_le) > NOUVEL_ESSAI_MS &&
      (a.type !== "Carte" || cartes.get(a.cle)?.numero)
  );
  const nouveaux: { cle: string; id: string }[] = [];
  let cherches = 0;
  let recents: CoteAEcrire[] = [];
  const vider = async () => {
    if (recents.length > 0) await enregistrer(recents);
    recents = [];
  };
  for (const a of aChercher) {
    if (Date.now() > finMs || requetesRestantes() < 3 || creditsLibres <= 0) break;
    if (places <= (a.affiche ? 0 : PLACES_RESERVEES)) break;
    let trouve: Awaited<ReturnType<typeof chercherValo>> = null;
    try {
      trouve = await chercherValo(valo, a, cartes.get(a.cle));
    } catch (e) {
      console.error(e);
      // Limite atteinte ou service en panne : on garde ce qui est trouvé, la suite au prochain passage.
      if (!(e instanceof ErreurValo) || e.bloquante || e.status >= 500) break;
    }
    cherches += 1;
    creditsLibres -= 1;
    // Au moins une place par article trouvé ; le compte exact est relu au prochain passage.
    if (trouve) {
      places -= 1;
      nouveaux.push({ cle: a.cle, id: trouve.id });
    }
    recents.push({
      cle: a.cle,
      valo_cherche_le: new Date().toISOString(),
      ...(trouve ? { id_valo: trouve.id, nom_trouve: trouve.nom } : {}),
    });
    if (recents.length >= 10) await vider();
  }
  await vider();
  await lire(nouveaux);
  return { prix, nouveaux: nouveaux.length, reste: aChercher.length - cherches };
}

export const releveService = {
  // dureeMs : temps donné au relevé (la fonction Vercel s'arrête à 5 minutes).
  async relever(jeton: string, dureeMs: number): Promise<Bilan> {
    const finMs = Date.now() + dureeMs;
    const { data, error } = await coteRepository.articles(jeton);
    throwIfDbError(error);
    const articles = articlesACoterSchema.parse(data);
    const enregistrer = async (cotes: CoteAEcrire[]) => {
      if (cotes.length === 0) return;
      const { error } = await coteRepository.enregistrer(jeton, cotes as Json);
      throwIfDbError(error);
    };

    const cartes = await reconnaitre(articles.filter((a) => !a.id_tcgdex || !a.id_valo));
    const tendances = await releverTcgdex(articles, cartes);
    await enregistrer(tendances);
    for (const t of tendances) {
      const article = articles.find((a) => a.cle === t.cle);
      if (article && typeof t.tendance === "number") article.tendance = t.tendance;
    }

    const cleValo = process.env.VALO_API_KEY;
    if (!cleValo) console.error("VALO_API_KEY absente : pas de prix français.");
    const valo = cleValo ? await releverValo(clientValo(cleValo), articles, cartes, finMs, enregistrer) : null;
    return {
      articles: articles.length,
      tendances: tendances.length,
      prix_fr: valo?.prix ?? 0,
      nouveaux: valo?.nouveaux ?? 0,
      reste_a_chercher: valo?.reste ?? 0,
    };
  },
};
