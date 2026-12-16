import {
  HistoryIcon,
  HouseIcon,
  LayersIcon,
  LayoutDashboardIcon,
  PackageIcon,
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

// Onglet affiché seulement aux administrateurs.
export const ADMIN_NAV_ITEM: NavItem = { href: "/admin", label: "Admin", icon: ShieldCheckIcon };

export const NEW_OPERATION_HREF = "/operations/nouvelle";

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
