import { lireProfil } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";
import { AdminNavLink } from "./nav-links";

// Onglet Admin : affiché seulement si l'utilisateur connecté est administrateur. (Ce n'est que l'affichage :
// la page Admin, ses actions et la base revérifient les droits.)
export async function AdminNav() {
  const user = await requireUser();
  const profil = await lireProfil(user.id).catch(() => null);
  if (!profil?.is_admin) return null;
  return <AdminNavLink />;
}
