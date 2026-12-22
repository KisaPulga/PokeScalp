import "server-only";
import { cache } from "react";
import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { userRepository } from "../repositories/user.repository";
import { BusinessError, DB_ERROR, throwIfDbError } from "../error";
import { authService } from "./auth.service";

// "use cache: private" : jamais gardé sur le serveur ; permet de préparer les pages avant le clic (voir ../lectures.ts).
async function utilisateurConnecte() {
  "use cache: private";
  cacheLife("session");
  return userRepository.getCurrentUser();
}

// Utilisateur connecté, ou redirection vers la connexion.
// À appeler dans chaque page / action qui lit ou écrit des données : le proxy
// protège déjà les pages, mais on ne s'appuie jamais uniquement sur lui.
// cache() : un seul appel par requête, même si plusieurs composants l'utilisent.
export const requireUser = cache(async () => {
  const user = await utilisateurConnecte();
  if (!user) redirect("/signin");
  return user;
});

export const userService = {
  async getProfil(idUser: string) {
    const { data, error } = await userRepository.getProfil(idUser);
    throwIfDbError(error);
    return data!;
  },

  async updatePseudo(idUser: string, pseudo: string) {
    const actuel = await this.getProfil(idUser);
    if (actuel.pseudo === pseudo) return actuel.pseudo;
    // Même pseudo avec d'autres majuscules : c'est le sien, pas besoin de vérifier.
    const memeNom = actuel.pseudo.toLowerCase() === pseudo.toLowerCase();
    if (!memeNom && !(await authService.isPseudoAvailable(pseudo))) {
      throw new BusinessError("Ce pseudo est déjà pris.", "pseudo");
    }
    const { data, error } = await userRepository.updatePseudo(idUser, pseudo);
    // Pris entre-temps par quelqu'un d'autre (index unique).
    if (error?.code === DB_ERROR.UNIQUE_VIOLATION) throw new BusinessError("Ce pseudo est déjà pris.", "pseudo");
    throwIfDbError(error);
    return data!.pseudo;
  },

  // La base refuse la désactivation tant qu'il reste une opération Random.
  async changerRandom(idUser: string, actif: boolean) {
    const { data, error } = await userRepository.updateRandom(idUser, actif);
    throwIfDbError(error);
    return data!.random_actif;
  },
};
