import { ADMIN_NAV_ITEM } from "@/lib/navigation";
import { estAdmin } from "@/server/services/admin.service";
import { NavLink } from "./nav-links";

// Onglet Admin : affiché seulement si l'utilisateur connecté est administrateur.
export async function AdminNav() {
  if (!(await estAdmin())) return null;
  return <NavLink item={ADMIN_NAV_ITEM} />;
}
