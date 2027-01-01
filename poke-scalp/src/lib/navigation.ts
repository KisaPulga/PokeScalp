import {
  BookOpenIcon,
  HistoryIcon,
  HouseIcon,
  LayersIcon,
  LayoutDashboardIcon,
  PackageIcon,
  RepeatIcon,
  ShieldCheckIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
  ScrollTextIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

// Pages de l'application connectée (sidebar desktop + menu mobile).
export const NAV_ITEMS: NavItem[] = [
  { href: "/main", label: "Accueil", icon: HouseIcon },
  { href: "/stock", label: "Stock", icon: PackageIcon },
  { href: "/blocs", label: "Blocs", icon: LayersIcon },
  { href: "/historique", label: "Historique", icon: HistoryIcon },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/abonnements", label: "Abonnements", icon: RepeatIcon },
  { href: "/amis", label: "Amis", icon: UsersIcon },
  { href: "/profil", label: "Profil", icon: UserIcon },
  { href: "/guide", label: "Guide débutant", icon: BookOpenIcon },
];

// Mobile : les pages courantes dans la barre d'onglets du bas (le « + » se place au milieu),
// les autres dans le menu du compte (bouton en haut à droite).
const ONGLETS_MOBILE = ["/main", "/stock", "/historique", "/dashboard"];
export const TAB_ITEMS = NAV_ITEMS.filter((item) => ONGLETS_MOBILE.includes(item.href));
export const MENU_ITEMS = NAV_ITEMS.filter((item) => !ONGLETS_MOBILE.includes(item.href));

// À part, juste au-dessus de la déconnexion.
export const NOUVEAUTES_ITEM: NavItem = { href: "/nouveautes", label: "Nouveautés", icon: ScrollTextIcon };

// Onglet affiché seulement aux administrateurs.
export const ADMIN_NAV_ITEM: NavItem = { href: "/admin", label: "Admin", icon: ShieldCheckIcon };

export const NEW_OPERATION_HREF = "/operations/nouvelle";

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
