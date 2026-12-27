import { requireUser } from "@/server/services/user.service";
import { VisiteGuide } from "./visite-guide";

// Visite du guide, proposée une fois à chaque compte.
export async function Visite() {
  const user = await requireUser();
  return user.visite ? <VisiteGuide /> : null;
}
