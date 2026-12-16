import "server-only";
import { cache } from "react";
import { adminRepository } from "../repositories/admin.repository";
import { userRepository } from "../repositories/user.repository";
import { BusinessError, DB_ERROR, throwIfDbError } from "../error";

export type ArticleAutre = Awaited<ReturnType<typeof adminService.articlesAutre>>[number];

// L'utilisateur connecté est-il administrateur ? (un seul appel par requête)
export const estAdmin = cache(async (): Promise<boolean> => {
  const user = await userRepository.getCurrentUser();
  if (!user) return false;
  const { data } = await userRepository.getProfil(user.id);
  return data?.is_admin ?? false;
});

// Double sécurité : la base refuse déjà tout à un non-admin, mais on le dit clairement.
async function requireAdmin() {
  if (!(await estAdmin())) throw new BusinessError("Réservé aux administrateurs.");
}

const NOM_PRIS = "Un article validé porte déjà ce nom : fusionne plutôt celui-ci dans l'existant.";

export const adminService = {
  async articlesAutre() {
    await requireAdmin();
    const { data, error } = await adminRepository.listArticlesAutre();
    throwIfDbError(error);
    return data ?? [];
  },

  // Valider rend l'article visible par tous dans la liste « Autre ».
  async valider(id: string, nom: string) {
    await requireAdmin();
    const { data, error } = await adminRepository.updateProduit(id, { nom, statut: "approved" });
    throwIfDbError(error, { [DB_ERROR.UNIQUE_VIOLATION]: NOM_PRIS });
    if (!data) throw new BusinessError("Article introuvable.");
  },

  async renommer(id: string, nom: string) {
    await requireAdmin();
    const { data, error } = await adminRepository.updateProduit(id, { nom });
    throwIfDbError(error, { [DB_ERROR.UNIQUE_VIOLATION]: NOM_PRIS });
    if (!data) throw new BusinessError("Article introuvable.");
  },

  async fusionner(idSource: string, idCible: string) {
    await requireAdmin();
    const { error } = await adminRepository.fusionner(idSource, idCible);
    throwIfDbError(error);
  },

  // Seulement un article que personne n'utilise : sinon il faut le fusionner.
  async supprimer(id: string) {
    await requireAdmin();
    const { data, error } = await adminRepository.deleteProduit(id);
    throwIfDbError(error, {
      [DB_ERROR.FOREIGN_KEY_VIOLATION]: "Cet article est utilisé dans des opérations : fusionne-le plutôt.",
    });
    if (!data) throw new BusinessError("Article introuvable.");
  },
};
