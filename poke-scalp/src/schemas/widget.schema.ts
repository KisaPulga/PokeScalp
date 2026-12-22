import { z } from "zod";

// Jeton du widget iPhone, tel que créé par creer_jeton_widget().
export const jetonWidgetSchema = z.string().regex(/^psw_[0-9a-f]{64}$/);

// Réponse de widget_stats(), renvoyée telle quelle par /api/widget.
export const widgetStatsSchema = z.object({
  annee: z.number(),
  benefice: z.number(),
  non_vendu: z.object({ tout: z.number(), scalp: z.number(), collection: z.number() }),
});

export type WidgetStats = z.output<typeof widgetStatsSchema>;
