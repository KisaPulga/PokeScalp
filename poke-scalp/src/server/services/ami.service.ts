import "server-only";
import { type Utilisateur, utilisateursSchema } from "@/schemas/ami.schema";
import { throwIfDbError } from "../error";
import { amiRepository } from "../repositories/ami.repository";

export const amiService = {
  async liste(): Promise<Utilisateur[]> {
    const { data, error } = await amiRepository.liste();
    throwIfDbError(error);
    return utilisateursSchema.parse(data ?? []);
  },

  // true : cette personne avait déjà demandé, on est amis tout de suite.
  async demander(idUser: string): Promise<boolean> {
    const { data, error } = await amiRepository.demander(idUser);
    throwIfDbError(error);
    return data ?? false;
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
