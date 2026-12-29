import "server-only";
import { cache } from "react";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { formatEuro } from "@/lib/format";
import { jetonCotesSchema } from "@/schemas/cote.schema";
import { type Appareil, type Cles, type PrixAtteints, clesSchema, demandesAAnnoncerSchema, prixAtteintsSchema } from "@/schemas/notification.schema";
import { BusinessError, throwIfDbError } from "../error";
import { notificationRepository } from "../repositories/notification.repository";

type Message = { titre: string; texte: string; url: string };
type Envoi = "recu" | "perime" | "echec";

// Contact demandé par les services de notification.
const SITE = "https://poke-scalp.vercel.app";
const DELAI_MS = 10_000;
// Téléphone éteint : la notification attend jusqu'à 12 h.
const ATTENTE_S = 12 * 3600;
const NOMS_MAX = 3;

// Clés de signature, créées à la première demande.
const lireCles = cache(async (jeton: string): Promise<Cles> => {
  const { data, error } = await notificationRepository.cles(jeton);
  throwIfDbError(error);
  const actuelles = clesSchema.parse(data);
  if (actuelles) return actuelles;
  const { publicKey, privateKey } = generateVAPIDKeys();
  // Deux demandes en même temps : la base garde les premières clés, et les rend aux deux.
  const creation = await notificationRepository.cles(jeton, { publique: publicKey, privee: privateKey });
  throwIfDbError(creation.error);
  return clesSchema.unwrap().parse(creation.data);
});

function jetonServeur(): string {
  const jeton = jetonCotesSchema.safeParse(process.env.CRON_SECRET);
  if (!jeton.success) throw new BusinessError("Les notifications ne sont pas disponibles ici.");
  return jeton.data;
}

async function envoyer(cles: Cles, { endpoint, p256dh, auth }: Appareil, message: Message): Promise<Envoi> {
  try {
    await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
      vapidDetails: { subject: SITE, publicKey: cles.publique, privateKey: cles.privee },
      TTL: ATTENTE_S,
      timeout: DELAI_MS,
    });
    return "recu";
  } catch (e) {
    const statut = e instanceof Error && "statusCode" in e ? e.statusCode : null;
    if (statut === 404 || statut === 410) return "perime";
    // Jamais l'adresse de l'appareil dans les journaux.
    console.error(`Notification non envoyée (${statut ?? (e instanceof Error ? e.message : "erreur")})`);
    return "echec";
  }
}

// Envoie à tous les appareils d'une personne. true : au moins un l'a reçu. Les appareils disparus s'ajoutent à perimes.
async function envoyerATous(cles: Cles, appareils: Appareil[], message: Message, perimes: string[]): Promise<boolean> {
  const envois = await Promise.all(appareils.map((a) => envoyer(cles, a, message)));
  perimes.push(...appareils.filter((_, i) => envois[i] === "perime").map((a) => a.endpoint));
  return envois.includes("recu");
}

export function messagePrixAtteints(articles: PrixAtteints["articles"]): Message {
  const url = "/stock?vise=1";
  if (articles.length === 1) {
    const [{ nom, marche, vise }] = articles;
    return { titre: "🚀 Prix atteint !", texte: `${nom} est à ${formatEuro(marche)}. Tu visais ${formatEuro(vise)}.`, url };
  }
  const noms = articles.slice(0, NOMS_MAX).map((a) => `${a.nom} (${formatEuro(a.marche)})`);
  const reste = articles.length - noms.length;
  return {
    titre: `🚀 ${articles.length} articles ont atteint ton prix`,
    texte: noms.join(", ") + (reste > 0 ? ` et ${reste} de plus` : ""),
    url,
  };
}

export function messageDemandes(pseudos: string[]): Message {
  const url = "/amis";
  if (pseudos.length === 1) return { titre: "👋 Demande d'ami", texte: `${pseudos[0]} veut t'ajouter en ami.`, url };
  const reste = pseudos.length - NOMS_MAX;
  return {
    titre: `👋 ${pseudos.length} demandes d'amis`,
    texte: pseudos.slice(0, NOMS_MAX).join(", ") + (reste > 0 ? ` et ${reste} de plus` : ""),
    url,
  };
}

export const notificationService = {
  async clePublique(): Promise<string> {
    return (await lireCles(jetonServeur())).publique;
  },

  async activer(appareil: Appareil, accueil: boolean): Promise<void> {
    const cles = await lireCles(jetonServeur());
    throwIfDbError((await notificationRepository.enregistrerAppareil(appareil)).error);
    if (!accueil) return;
    const envoi = await envoyer(cles, appareil, {
      titre: "🚀 C'est activé !",
      texte: "Tu seras prévenu ici pour tes prix visés et tes demandes d'amis.",
      url: "/main",
    });
    if (envoi === "perime") {
      await this.retirer(appareil.endpoint);
      throw new BusinessError("Ton téléphone a refusé la notification, réessaie.");
    }
  },

  async retirer(endpoint: string): Promise<void> {
    throwIfDbError((await notificationRepository.retirerAppareil(endpoint)).error);
  },

  // Après le relevé des prix : une notification par personne, une seule fois par prix visé. Si aucun de ses appareils
  // ne la reçoit, elle est retentée au relevé suivant.
  async prevenir(jeton: string): Promise<number> {
    const { data, error } = await notificationRepository.prixAtteints(jeton);
    throwIfDbError(error);
    const personnes = prixAtteintsSchema.parse(data);
    if (personnes.length === 0) return 0;

    const cles = await lireCles(jeton);
    const ids: string[] = [];
    const perimes: string[] = [];
    let prevenues = 0;
    await Promise.all(
      personnes.map(async ({ articles, appareils }) => {
        if (!(await envoyerATous(cles, appareils, messagePrixAtteints(articles), perimes))) return;
        prevenues++;
        ids.push(...articles.flatMap((a) => a.ids));
      })
    );
    throwIfDbError((await notificationRepository.envoyees(jeton, ids, perimes)).error);
    return prevenues;
  },

  // Demandes d'amis pas encore annoncées : juste après l'envoi d'une demande (à cette personne seulement), et chaque
  // matin pour celles qui n'ont pas pu partir.
  async annoncerDemandes(jeton: string = jetonServeur(), destinataire?: string): Promise<number> {
    const { data, error } = await notificationRepository.demandesAAnnoncer(jeton, destinataire);
    throwIfDbError(error);
    const personnes = demandesAAnnoncerSchema.parse(data);
    if (personnes.length === 0) return 0;

    const cles = await lireCles(jeton);
    const perimes: string[] = [];
    const recues = await Promise.all(
      personnes.map(async ({ destinataire, demandeurs, appareils }) => {
        const message = messageDemandes(demandeurs.map((d) => d.pseudo));
        if (!(await envoyerATous(cles, appareils, message, perimes))) return false;
        const ids = demandeurs.map((d) => d.id_user);
        throwIfDbError((await notificationRepository.demandesAnnoncees(jeton, destinataire, ids)).error);
        return true;
      })
    );
    if (perimes.length > 0) throwIfDbError((await notificationRepository.envoyees(jeton, [], perimes)).error);
    return recues.filter(Boolean).length;
  },
};
