import {
  HistoryIcon,
  HouseIcon,
  LayersIcon,
  LayoutDashboardIcon,
  PackageIcon,
  SmartphoneIcon,
  ShieldCheckIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

// Pages de l'application connectée (sidebar desktop + menu mobile).
export const NAV_ITEMS: NavItem[] = [
  { href: "/main", label: "Accueil", icon: HouseIcon },
  { href: "/stock", label: "Stock", icon: PackageIcon },
  { href: "/blocs", label: "Blocs", icon: LayersIcon },
  { href: "/historique", label: "Historique", icon: HistoryIcon },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/profil", label: "Profil", icon: UserIcon },
];

// Mobile : les pages courantes dans la barre d'onglets du bas (le « + » se place au milieu),
// les autres dans le menu du compte (bouton en haut à droite).
const ONGLETS_MOBILE = ["/main", "/stock", "/historique", "/dashboard"];
export const TAB_ITEMS = NAV_ITEMS.filter((item) => ONGLETS_MOBILE.includes(item.href));
export const MENU_ITEMS = NAV_ITEMS.filter((item) => !ONGLETS_MOBILE.includes(item.href));

// Onglet affiché seulement aux administrateurs.
export const ADMIN_NAV_ITEM: NavItem = { href: "/admin", label: "Admin", icon: ShieldCheckIcon };

// Tout en bas du menu, au-dessus de la déconnexion.
export const WIDGETS_NAV_ITEM: NavItem = { href: "/widgets", label: "Widgets", icon: SmartphoneIcon };

export const NEW_OPERATION_HREF = "/operations/nouvelle";

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
