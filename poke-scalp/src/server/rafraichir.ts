import "server-only";
import { updateTag } from "next/cache";

// À appeler dans une action qui vient d'écrire : le navigateur oublie toutes les pages qu'il gardait (visitées ou
// préparées d'avance) et relit des données à jour.
// - refresh() ne suffit pas : il laisse en place les pages préparées d'avance.
// - revalidatePath("/", "layout") viderait aussi, à chaque enregistrement, le cache partagé des catalogues de photos.
// Aucune donnée du serveur ne porte cette étiquette : elle sert seulement à prévenir le navigateur.
export function rafraichir() {
  updateTag("pages-utilisateur");
}
