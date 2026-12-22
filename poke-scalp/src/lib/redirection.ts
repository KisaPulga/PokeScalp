import { unstable_rethrow } from "next/navigation";

// Une action serveur qui redirige (redirect()) rejette sa promesse : c'est une réussite, la page suivante arrive.
// Appelle `reussite` dans ce cas ; l'erreur est toujours relancée, car c'est Next.js qui change de page avec.
export async function avecRedirection<T>(action: Promise<T>, reussite: () => void): Promise<T> {
  try {
    return await action;
  } catch (e) {
    try {
      unstable_rethrow(e);
    } catch {
      reussite();
    }
    throw e;
  }
}
