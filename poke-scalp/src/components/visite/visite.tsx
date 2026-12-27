import { requireUser } from "@/server/services/user.service";
import { VisiteGuide } from "./visite-guide";

// Première visite d'un nouveau compte : rien pour les autres.
export async function Visite() {
  const user = await requireUser();
  return user.visite ? <VisiteGuide /> : null;
}
