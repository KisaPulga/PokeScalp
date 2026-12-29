import { z } from "zod";

// Services de notification des navigateurs : le serveur n'écrit à aucune autre adresse (la base le vérifie aussi).
const ENDPOINT =
  /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\//;

export const endpointSchema = z.string().max(1000).regex(ENDPOINT, "Ce navigateur n'est pas pris en charge.");

// Ce que donne le navigateur quand la personne accepte les notifications.
export const appareilSchema = z.object({
  endpoint: endpointSchema,
  p256dh: z.string().regex(/^[A-Za-z0-9_-]{80,100}$/),
  auth: z.string().regex(/^[A-Za-z0-9_-]{16,40}$/),
});
export type Appareil = z.output<typeof appareilSchema>;

// accueil : envoie une première notification, pour montrer que ça marche.
export const activationSchema = z.object({ appareil: appareilSchema, accueil: z.boolean() });

// Réponses de cles_notifications(), prix_atteints() et demandes_a_annoncer().
export const clesSchema = z.object({ publique: z.string(), privee: z.string() }).nullable();
export type Cles = NonNullable<z.output<typeof clesSchema>>;

export const prixAtteintsSchema = z.array(
  z.object({
    articles: z.array(z.object({ nom: z.string(), vise: z.number(), marche: z.number(), ids: z.array(z.string()) })).min(1),
    appareils: z.array(appareilSchema),
  })
);
export const demandesAAnnoncerSchema = z.array(
  z.object({
    destinataire: z.string(),
    demandeurs: z.array(z.object({ id_user: z.string(), pseudo: z.string() })).min(1),
    appareils: z.array(appareilSchema),
  })
);
export type PrixAtteints = z.output<typeof prixAtteintsSchema>[number];
