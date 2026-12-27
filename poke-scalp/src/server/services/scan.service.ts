import "server-only";
import { type CarteScannee, type LectureCarte, type ResultatScan, choisirCartes, corrigerLecture, seriesPossibles } from "@/lib/scan";
import { lectureSchema, reponseIaSchema } from "@/schemas/scan.schema";
import { BusinessError, throwIfDbError } from "../error";
import { scanRepository } from "../repositories/scan.repository";
import { catalogueService } from "./catalogue.service";
import { cartesDeSerie, totauxTcgdex } from "./photo.service";

const CONSIGNE = `Photo d'une carte Pokémon. Lis seulement ce qui est imprimé. Réponds en JSON : {"nom": nom complet en haut de la carte, "numero": numéro de collection dans un coin du bas, exactement comme imprimé (par exemple 012/345 ou un code promo), "code": code de l'extension écrit dans le petit cadre en bas, sinon null, "langue": fr, en ou ja}. Le numéro de collection n'est pas le numéro du Pokédex (N° ...). Si un champ est illisible, mets null, n'invente pas.`;

// La même IA (Qwen) chez deux hébergeurs gratuits, essayés dans l'ordre : Groq est le plus rapide mais limité à quelques
// scans par minute ; Cloudflare prend le relais dès que Groq refuse ou ne répond pas.
type Hebergeur = { nom: string; url: string; cle: string; options: Record<string, unknown>; delai: number };

function hebergeurs(): Hebergeur[] {
  const { GROQ_API_KEY: groq, CLOUDFLARE_ACCOUNT_ID: compte, CLOUDFLARE_API_TOKEN: cloudflare } = process.env;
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
  if (!reponse.ok) throw new Error(`refus ${reponse.status} ${(await reponse.text()).slice(0, 200)}`);
  const { choices } = reponseIaSchema.parse(await reponse.json());
  return corrigerLecture(lectureSchema.parse(JSON.parse(choices[0].message.content)));
}

async function lire(photo: Blob): Promise<LectureCarte> {
  const image = `data:image/jpeg;base64,${Buffer.from(await photo.arrayBuffer()).toString("base64")}`;
  for (const hebergeur of hebergeurs()) {
    try {
      return await demander(hebergeur, image);
    } catch (e) {
      console.warn(`Scan : ${hebergeur.nom} n'a pas répondu`, e instanceof Error ? e.message : e);
    }
  }
  throw new BusinessError("Le scan est débordé pour le moment. Réessaie dans quelques minutes, ou ajoute la carte à la main.");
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
  async analyser(photo: Blob): Promise<ResultatScan> {
    if (hebergeurs().length === 0) throw new BusinessError("Le scan n'est pas disponible.");
    const { data, error } = await scanRepository.utiliser();
    throwIfDbError(error);
    const lecture = await lire(photo);
    return {
      cartes: await chercher(lecture),
      lue: [lecture.nom, lecture.numero].filter(Boolean).join(" ") || null,
      restants: data ?? 0,
    };
  },
};
