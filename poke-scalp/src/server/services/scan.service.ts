import "server-only";
import { type CartePrix, type CarteScannee, type LectureCarte, type ReponseScan, choisirCartes, corrigerLecture, seriesPossibles } from "@/lib/scan";
import { lectureSchema, reponseIaSchema } from "@/schemas/scan.schema";
import { BusinessError, throwIfDbError } from "../error";
import { scanRepository } from "../repositories/scan.repository";
import { catalogueService } from "./catalogue.service";
import { cartesDeSerie, totauxTcgdex } from "./photo.service";
import { type SetsJaponais, tendanceService } from "./tendance.service";

const CONSIGNE = `Photo d'une carte Pokémon. Lis seulement ce qui est imprimé. Réponds en JSON : {"nom": nom complet en haut de la carte, "numero": numéro de collection dans un coin du bas, exactement comme imprimé (par exemple 012/345 ou un code promo), "code": code de l'extension écrit dans le petit cadre en bas, sinon null, "langue": fr, en ou ja}. Le numéro de collection n'est pas le numéro du Pokédex (N° ...). Si un champ est illisible, mets null, n'invente pas.`;

// La même IA (Qwen) chez deux hébergeurs gratuits, essayés dans l'ordre : Groq est le plus rapide mais limité à quelques
// scans par minute ; Cloudflare prend le relais dès que Groq refuse ou ne répond pas.
type Hebergeur = { nom: string; url: string; cle: string; options: Record<string, unknown>; delai: number };

// Valeur collée avec un retour à la ligne, ou plusieurs fois de suite : seul le premier morceau compte.
const reglage = (valeur: string | undefined) => valeur?.trim().split(/\s+/)[0] || null;

function hebergeurs(): Hebergeur[] {
  const groq = reglage(process.env.GROQ_API_KEY);
  const compte = reglage(process.env.CLOUDFLARE_ACCOUNT_ID);
  const cloudflare = reglage(process.env.CLOUDFLARE_API_TOKEN);
  return [
    ...(groq
      ? [{
          nom: "Groq",
          url: "https://api.groq.com/openai/v1/chat/completions",
          cle: groq,
          options: { model: "qwen/qwen3.8-27b", reasoning_effort: "none" },
          delai: 10_000,
        }]
      : []),
    ...(compte && cloudflare
      ? [{
          nom: "Cloudflare",
          url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(compte)}/ai/v1/chat/completions`,
          cle: cloudflare,
          options: { model: "@cf/qwen/qwen3.8-27b", chat_template_kwargs: { enable_thinking: false } },
          delai: 40_000,
        }]
      : []),
  ];
}

// Seuls les messages écrits ici vont dans les journaux : celui d'une erreur de fetch peut contenir la clé.
class Refus extends Error {}

// Hébergeur débordé : secondes à attendre d'après lui, une minute s'il ne le dit pas.
class Deborde extends Refus {
  readonly attente: number;

  constructor(reponse: Response) {
    super("trop de demandes");
    const secondes = Number(reponse.headers.get("retry-after"));
    this.attente = secondes > 0 ? Math.min(Math.ceil(secondes), 86_400) : 60;
  }
}

async function demander({ url, cle, options, delai }: Hebergeur, image: string): Promise<LectureCarte> {
  const reponse = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cle}` },
    body: JSON.stringify({
      ...options,
      temperature: 0,
      max_completion_tokens: 300,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: [{ type: "text", text: CONSIGNE }, { type: "image_url", image_url: { url: image } }] }],
    }),
    signal: AbortSignal.timeout(delai),
  });
  if (reponse.status === 429) throw new Deborde(reponse);
  if (!reponse.ok) throw new Refus(`refus ${reponse.status}`);
  const { choices } = reponseIaSchema.parse(await reponse.json());
  return corrigerLecture(lectureSchema.parse(JSON.parse(choices[0].message.content)));
}

async function lire(photo: Blob): Promise<LectureCarte | { attente: number }> {
  const image = `data:image/jpeg;base64,${Buffer.from(await photo.arrayBuffer()).toString("base64")}`;
  const attentes: number[] = [];
  for (const hebergeur of hebergeurs()) {
    try {
      return await demander(hebergeur, image);
    } catch (e) {
      console.warn(`Scan : ${hebergeur.nom} n'a pas répondu`, e instanceof Refus ? e.message : e instanceof Error ? e.name : "erreur");
      if (e instanceof Deborde) attentes.push(e.attente);
    }
  }
  if (attentes.length > 0) return { attente: Math.min(...attentes) };
  throw new BusinessError("Le scan ne répond pas pour le moment. Réessaie dans quelques minutes, ou ajoute la carte à la main.");
}

async function chercher(lecture: LectureCarte): Promise<CarteScannee[]> {
  const [{ series }, totaux] = await Promise.all([catalogueService.getBlocsEtSeries(), totauxTcgdex()]);
  const cartes = await Promise.all(
    seriesPossibles(series, lecture, totaux).map(async (serie) =>
      (await cartesDeSerie(serie, lecture.langue)).map((photo) => ({
        photo,
        id_serie: serie.id_serie,
        serie_nom: serie.nom,
        langue: lecture.langue,
      }))
    )
  );
  return choisirCartes(cartes.flat(), lecture);
}

export const scanService = {
  // Sans clé, le bouton Scanner n'est pas proposé.
  actif: () => hebergeurs().length > 0,

  async restants(): Promise<number> {
    const { data, error } = await scanRepository.restants();
    throwIfDbError(error);
    return data ?? 0;
  },

  // Rien n'est enregistré ici : la photo ne part dans le stockage qu'avec l'opération, si la carte est ajoutée.
  async analyser(photo: Blob): Promise<ReponseScan> {
    if (hebergeurs().length === 0) throw new BusinessError("Le scan n'est pas disponible.");
    // Une photo que l'IA n'a pas pu prendre n'est pas comptée : on vérifie d'abord, on compte après la lecture.
    const lecture = (await scanService.restants()) > 0 ? await lire(photo) : null;
    if (lecture && "attente" in lecture) return lecture;
    const { data, error } = await scanRepository.utiliser();
    throwIfDbError(error);
    if (!lecture) throw new BusinessError("Le scan n'est pas disponible.");
    return {
      cartes: await chercher(lecture),
      lue: [lecture.nom, lecture.numero].filter(Boolean).join(" ") || null,
      restants: data ?? 0,
    };
  },
  // « Prix rapide » : la même lecture, avec la tendance de chaque carte trouvée. N'utilise pas Valo.Data (limité à 250
  // articles par mois), et n'enregistre rien.
  async analyserPrix(photo: Blob): Promise<ReponseScan<CartePrix>> {
    const reponse = await scanService.analyser(photo);
    if ("attente" in reponse) return reponse;
    const { series } = await catalogueService.getBlocsEtSeries();
    const sets: SetsJaponais = new Map();
    const cartes = await Promise.all(
      reponse.cartes.map(async (carte) => {
        const code = series.find((s) => s.id_serie === carte.id_serie)?.code;
        const id = await tendanceService.idTcgdex(carte.photo, carte.langue, code, sets);
        return { ...carte, prix: (id && (await tendanceService.lire(id, carte.langue))?.prix) || null };
      })
    );
    return { ...reponse, cartes };
  },
};
