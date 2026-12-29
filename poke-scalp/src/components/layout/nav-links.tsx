"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LienEnCours } from "@/components/lien-en-cours";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_ITEM, NAV_ITEMS, NOUVEAUTES_ITEM, type NavItem, isActivePath } from "@/lib/navigation";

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

// Liens hors de la liste. Leur page est fixée ici : un composant serveur ne peut pas passer l'icône (une fonction) à un
// composant client.
// Onglet Admin, ajouté seulement pour les administrateurs.
export const AdminNavLink = () => <LienSeul item={ADMIN_NAV_ITEM} />;
// Nouveautés, au-dessus de la déconnexion.
export const NouveautesNavLink = ({ onNavigate }: { onNavigate?: () => void }) => <LienSeul item={NOUVEAUTES_ITEM} onNavigate={onNavigate} />;

function LienSeul(props: { item: NavItem; onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavItemLink {...props} pathname={null} />}>
      <ActiveNavLink {...props} />
    </Suspense>
  );
}

function ActiveNavLink(props: { item: NavItem; onNavigate?: () => void }) {
  return <NavItemLink {...props} pathname={usePathname()} />;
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
      prefetch
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      data-visite={href === "/guide" ? "guide" : undefined}
      className={cn(
        "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors has-data-en-cours:bg-sidebar-accent has-data-en-cours:text-sidebar-accent-foreground",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
      )}
    >
      <Icon className={cn("size-4", active && "text-primary")} />
      {label}
      <LienEnCours />
    </Link>
  );
}
