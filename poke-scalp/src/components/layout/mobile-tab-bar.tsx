"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { LienEnCours } from "@/components/lien-en-cours";
import { cn } from "@/lib/utils";
import { NEW_OPERATION_HREF, TAB_ITEMS, type NavItem, isActivePath } from "@/lib/navigation";

// Barre d'onglets du bas (mobile uniquement, cachée sur un écran très bas) : 2 onglets, le « + » d'ajout au milieu, 2 onglets.
// Suspense : l'adresse courante n'est connue qu'à l'exécution sur les pages dynamiques.
export function MobileTabBar() {
  return (
    <Suspense fallback={<Barre pathname={null} />}>
      <BarreActive />
    </Suspense>
  );
}

function BarreActive() {
  return <Barre pathname={usePathname()} />;
}

function Barre({ pathname }: { pathname: string | null }) {
  const ajoutActif = pathname === NEW_OPERATION_HREF;
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur bas:hidden lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        {TAB_ITEMS.slice(0, 2).map((item) => (
          <Onglet key={item.href} item={item} pathname={pathname} />
        ))}
        <div className="flex justify-center">
          <Link
            href={NEW_OPERATION_HREF}
            prefetch
            aria-label="Ajouter une opération"
            aria-current={ajoutActif ? "page" : undefined}
            className="-mt-7 flex size-14 items-center justify-center rounded-full fond-or text-primary-foreground shadow-lg ring-4 shadow-primary/40 ring-background transition-transform active:scale-95"
          >
            <PlusIcon className="size-6" />
          </Link>
        </div>
        {TAB_ITEMS.slice(2).map((item) => (
          <Onglet key={item.href} item={item} pathname={pathname} />
        ))}
      </div>
    </nav>
  );
}

function Onglet({ item: { href, label, icon: Icon }, pathname }: { item: NavItem; pathname: string | null }) {
  const actif = pathname !== null && isActivePath(pathname, href);
  return (
    <Link
      href={href}
      prefetch
      aria-current={actif ? "page" : undefined}
      className={cn(
        "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors has-data-en-cours:text-primary",
        actif ? "text-primary" : "text-muted-foreground active:text-foreground"
      )}
    >
      <Icon className="size-5" />
      {label}
      <LienEnCours />
    </Link>
  );
}
