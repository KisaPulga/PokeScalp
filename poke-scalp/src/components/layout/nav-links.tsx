"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_ITEM, NAV_ITEMS, WIDGETS_NAV_ITEM, type NavItem, isActivePath } from "@/lib/navigation";

type NavLinksProps = { onNavigate?: () => void; items?: NavItem[] };

// L'adresse courante n'est connue qu'à l'exécution sur les pages dynamiques (ex. /operations/[id]) :
// le menu s'affiche d'abord sans page active, puis se met à jour.
export function NavLinks(props: NavLinksProps) {
  return (
    <Suspense fallback={<NavList {...props} pathname={null} />}>
      <ActiveNavLinks {...props} />
    </Suspense>
  );
}

function ActiveNavLinks(props: NavLinksProps) {
  return <NavList {...props} pathname={usePathname()} />;
}

function NavList({ onNavigate, items = NAV_ITEMS, pathname }: NavLinksProps & { pathname: string | null }) {
  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => (
        <NavItemLink key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} />
      ))}
    </nav>
  );
}

// Onglet Admin, ajouté seulement pour les administrateurs. Sans props : un composant serveur ne peut pas
// passer l'icône (une fonction) à un composant client.
export function AdminNavLink() {
  return (
    <Suspense fallback={<NavItemLink item={ADMIN_NAV_ITEM} pathname={null} />}>
      <ActiveNavLink item={ADMIN_NAV_ITEM} />
    </Suspense>
  );
}

// Onglet Widgets, tout en bas du menu (même remarque que pour l'onglet Admin).
export function WidgetsNavLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavItemLink item={WIDGETS_NAV_ITEM} pathname={null} onNavigate={onNavigate} />}>
      <ActiveNavLink item={WIDGETS_NAV_ITEM} onNavigate={onNavigate} />
    </Suspense>
  );
}

function ActiveNavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  return <NavItemLink item={item} pathname={usePathname()} onNavigate={onNavigate} />;
}

function NavItemLink({
  item: { href, label, icon: Icon },
  pathname,
  onNavigate,
}: {
  item: NavItem;
  pathname: string | null;
  onNavigate?: () => void;
}) {
  const active = pathname !== null && isActivePath(pathname, href);
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
      )}
    >
      <Icon className={cn("size-4", active && "text-primary")} />
      {label}
    </Link>
  );
}
