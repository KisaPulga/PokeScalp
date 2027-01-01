import "server-only";
import type { Abonnement } from "@/lib/abonnement";
import type { AbonnementValues } from "@/schemas/abonnement.schema";
import { throwIfDbError } from "../error";
import { abonnementRepository } from "../repositories/abonnement.repository";

const versLigne = (a: AbonnementValues) => ({ ...a, date_fin: a.date_fin || null });

export const abonnementService = {
  async liste(): Promise<Abonnement[]> {
    const { data, error } = await abonnementRepository.liste();
    throwIfDbError(error);
    return (data ?? []).map((a) => ({ ...a, prix_mois: Number(a.prix_mois) }));
  },
  async creer(values: AbonnementValues): Promise<void> {
    const { error } = await abonnementRepository.creer(versLigne(values));
    throwIfDbError(error);
  },
  async modifier(id: string, values: AbonnementValues): Promise<void> {
    const { error } = await abonnementRepository.modifier(id, versLigne(values));
    throwIfDbError(error);
  },
  async supprimer(id: string): Promise<void> {
    const { error } = await abonnementRepository.supprimer(id);
    throwIfDbError(error);
  },
};
