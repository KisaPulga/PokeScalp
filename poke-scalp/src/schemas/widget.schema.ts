import { z } from "zod";

// Jeton du widget iPhone, tel que créé par creer_jeton_widget().
export const jetonWidgetSchema = z.string().regex(/^psw_[0-9a-f]{64}$/);

// Réponse de widget_stats(). benefice_total (depuis le début) et random manquent tant que la fonction SQL n'est pas à jour.
export const widgetStatsSchema = z.object({
  annee: z.number(),
  benefice: z.number(),
  benefice_total: z.number().optional(),
  non_vendu: z.object({ tout: z.number(), scalp: z.number(), collection: z.number(), random: z.number().default(0) }),
});

// Réponse de /api/widget : rank = clé du niveau (logo public/ranks/<clé>.png), null si non classé ou inconnu.
// annee : texte affiché en haut du widget, tel quel par les scripts déjà installés.
export type WidgetStats = Omit<z.output<typeof widgetStatsSchema>, "annee"> & { annee: string; rank: string | null };
