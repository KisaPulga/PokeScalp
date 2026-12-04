import "server-only";
import { redirect } from "next/navigation";
import { userRepository } from "../repositories/user.repository";
import { throwIfDbError } from "../error";

// Renvoie l'utilisateur connecté, ou redirige vers la connexion.
// À appeler au début de chaque page / action qui demande d'être connecté.
export async function requireUser() {
  const user = await userRepository.getCurrentUser();
  if (!user) redirect("/signin");
  return user;
}

export const userService = {
  async getProfil(idUser: string) {
    const { data, error } = await userRepository.getProfil(idUser);
    throwIfDbError(error);
    return data!;
  },
};
