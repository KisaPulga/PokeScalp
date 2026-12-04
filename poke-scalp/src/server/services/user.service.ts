import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { userRepository } from "../repositories/user.repository";
import { throwIfDbError } from "../error";

// Utilisateur connecté, ou redirection vers la connexion.
// À appeler dans chaque page / action qui lit ou écrit des données : le proxy
// protège déjà les pages, mais on ne s'appuie jamais uniquement sur lui.
// cache() : un seul appel par requête, même si plusieurs composants l'utilisent.
export const requireUser = cache(async () => {
  const user = await userRepository.getCurrentUser();
  if (!user) redirect("/signin");
  return user;
});

export const userService = {
  async getProfil(idUser: string) {
    const { data, error } = await userRepository.getProfil(idUser);
    throwIfDbError(error);
    return data!;
  },
};
