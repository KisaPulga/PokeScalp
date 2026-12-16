import { estAdmin } from "@/server/services/admin.service";
import { AdminNavLink } from "./nav-links";

// Onglet Admin : affiché seulement si l'utilisateur connecté est administrateur.
export async function AdminNav() {
  if (!(await estAdmin())) return null;
  return <AdminNavLink />;
}
