import { avantNouveauLogo } from "@/lib/etapes";
import { lignesVisees } from "@/lib/prix-vise";
import { lireProfil, lireStock } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";
import { Notifications } from "@/components/notifications/notifications";
import { NouveauLogo } from "./nouveau-logo";
import { VisiteGuide } from "./visite-guide";

// Visite du guide, proposée une fois à chaque compte. Ensuite seulement, le nouveau logo pour les anciens comptes,
// puis les notifications, dès qu'un article en stock a un prix visé.
export async function Visite() {
  const user = await requireUser();
  if (user.visite) return <VisiteGuide />;
  if (user.logo && avantNouveauLogo((await lireProfil(user.id)).created_at)) return <NouveauLogo />;
  return <Notifications proposer={lignesVisees(await lireStock()).length > 0} />;
}
