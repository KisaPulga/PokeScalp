import { avantNouveauLogo } from "@/lib/etapes";
import { lireProfil } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";
import { NouveauLogo } from "./nouveau-logo";
import { VisiteGuide } from "./visite-guide";

// Visite du guide, proposée une fois à chaque compte. Ensuite seulement, le nouveau logo pour les anciens comptes.
export async function Visite() {
  const user = await requireUser();
  if (user.visite) return <VisiteGuide />;
  if (user.logo && avantNouveauLogo((await lireProfil(user.id)).created_at)) return <NouveauLogo />;
  return null;
}
