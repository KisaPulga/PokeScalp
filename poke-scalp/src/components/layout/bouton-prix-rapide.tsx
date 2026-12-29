import { PrixRapide } from "@/components/scan/prix-rapide";
import { scanService } from "@/server/services/scan.service";
import { requireUser } from "@/server/services/user.service";

// Icône de scan de la barre du haut : absente si l'IA n'est pas configurée.
export async function BoutonPrixRapide() {
  await requireUser();
  return scanService.actif() ? <PrixRapide /> : null;
}
