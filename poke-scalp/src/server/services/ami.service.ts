import "server-only";
import { after } from "next/server";
import { type Duel, type Utilisateur, duelSchema, utilisateursSchema } from "@/schemas/ami.schema";
import { throwIfDbError } from "../error";
import { amiRepository } from "../repositories/ami.repository";
import { notificationService } from "./notification.service";

export const amiService = {
  async liste(): Promise<Utilisateur[]> {
    const { data, error } = await amiRepository.liste();
    throwIfDbError(error);
    return utilisateursSchema.parse(data ?? []);
  },

  // null : on n'est pas (ou plus) amis.
  async duel(idUser: string): Promise<Duel | null> {
    const { data, error } = await amiRepository.duel(idUser);
    throwIfDbError(error);
    return duelSchema.parse(data);
  },

  // true : cette personne avait déjà demandé, on est amis tout de suite.
  async demander(idUser: string): Promise<boolean> {
    const { data, error } = await amiRepository.demander(idUser);
    throwIfDbError(error);
    const amis = data ?? false;
    // Une fois la réponse partie : une panne des notifications ne bloque jamais la demande.
    if (!amis) {
      after(() =>
        notificationService
          .annoncerDemandes(undefined, idUser)
          .catch((e) => console.error("Demande d'ami non annoncée", e instanceof Error ? e.message : e))
      );
    }
    return amis;
  },

  async accepter(idUser: string) {
    const { error } = await amiRepository.accepter(idUser);
    throwIfDbError(error);
  },

  // Refuser ou annuler une demande, ou retirer un ami.
  async retirer(idUser: string) {
    const { error } = await amiRepository.retirer(idUser);
    throwIfDbError(error);
  },
};
