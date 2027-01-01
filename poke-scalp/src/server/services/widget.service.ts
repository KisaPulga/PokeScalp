import "server-only";
import { rankDe } from "@/lib/ranks";
import { widgetStatsSchema, type WidgetStats } from "@/schemas/widget.schema";
import { throwIfDbError } from "../error";
import { widgetRepository } from "../repositories/widget.repository";

export const widgetService = {
  // Le profil et le guide doivent rester utilisables si la table du widget n'est pas encore installée : on journalise seulement.
  async estActif(): Promise<boolean> {
    const { data, error } = await widgetRepository.getJeton();
    if (error) console.error(`Jeton du widget illisible (${error.code}) : ${error.message}`);
    return Boolean(data);
  },

  // Le jeton n'est lisible qu'ici, à sa création. L'ancien ne marche plus.
  async creerJeton(): Promise<string> {
    const { data, error } = await widgetRepository.creerJeton();
    throwIfDbError(error);
    return data!;
  },

  async supprimerJeton(): Promise<void> {
    const { error } = await widgetRepository.supprimerJeton();
    throwIfDbError(error);
  },

  // null : jeton inconnu ou révoqué.
  async getStats(jeton: string): Promise<WidgetStats | null> {
    const { data, error } = await widgetRepository.getStats(jeton);
    throwIfDbError(error);
    if (data === null) return null;
    const stats = widgetStatsSchema.parse(data);
    return { ...stats, annee: "12 mois", rank: rankDe(stats.benefice_total ?? 0).actuel?.cle ?? null };
  },
};
