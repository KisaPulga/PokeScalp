"use client";

import { useState, type ReactNode } from "react";
import { MENU_ITEMS, NAV_ITEMS } from "@/lib/navigation";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "./logo";
import { NavLinks, NouveautesNavLink } from "./nav-links";
import { cn } from "@/lib/utils";
import { NewOperationButton } from "./new-operation-button";
import { SignOutButton } from "./sign-out-button";

// Barre du haut sur mobile : logo, et à droite le menu burger (Blocs, Amis, Profil, Guide débutant, Admin, Nouveautés, déconnexion).
// Les pages courantes sont dans la barre d'onglets du bas (MobileTabBar). Écran très bas (variante `bas`) : cette barre
// disparaît, et le menu contient aussi l'ajout et toutes les pages.
// prixRapide : bouton de scan à gauche du menu (rendu côté serveur, seulement si le scan est disponible).
// adminLink : onglet Admin (rendu côté serveur, seulement pour les administrateurs).
export function MobileHeader({ adminLink, prixRapide }: { adminLink?: ReactNode; prixRapide?: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-14 bas:h-12 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur lg:hidden">
      <Logo />
      <div className="ml-auto">{prixRapide}</div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          aria-label="Ouvrir le menu"
          data-visite="menu"
          className="flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-accent"
        >
          <Barres croix={open} />
        </SheetTrigger>
        <SheetContent side="right" showCloseButton={false} className="group/menu w-72 gap-6 overflow-y-auto bg-sidebar p-4 bas:gap-3">
          <SheetTitle className="px-2 pt-2">Menu</SheetTitle>
          {/* le menu se ferme quand on choisit une page */}
          <div className="flex flex-col gap-1">
            <div className="bas:hidden">
              <NavLinks items={MENU_ITEMS} onNavigate={() => setOpen(false)} />
            </div>
            <div className="hidden flex-col gap-3 bas:flex">
              <div onClick={() => setOpen(false)}>
                <NewOperationButton />
              </div>
              <NavLinks items={NAV_ITEMS} onNavigate={() => setOpen(false)} />
            </div>
            {/* le clic sur l'onglet Admin remonte ici : le menu se ferme aussi */}
            <div onClick={() => setOpen(false)}>{adminLink}</div>
          </div>
          <div className="mt-auto flex flex-col gap-1">
            <NouveautesNavLink onNavigate={() => setOpen(false)} />
            <SignOutButton />
          </div>
          {/* Posé exactement sur le bouton du haut, qu'il remplace menu ouvert. Le panneau glisse de 2,5rem en s'ouvrant et
              en se fermant : le bouton recule d'autant, pour que les barres se transforment sur place. */}
          <SheetClose
            aria-label="Fermer le menu"
            className="absolute top-[5.5px] right-4 flex size-11 items-center justify-center rounded-lg text-foreground transition-[translate] duration-200 ease-in-out outline-none group-data-ending-style/menu:-translate-x-10 group-data-starting-style/menu:-translate-x-10 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 bas:top-[1.5px]"
          >
            <Barres croix suitMenu />
          </SheetClose>
        </SheetContent>
      </Sheet>
    </header>
  );
}

// Les 3 barres du menu, qui se croisent quand il est ouvert.
// suitMenu : dans le panneau, elles partent des 3 barres à l'ouverture et y reviennent à la fermeture.
function Barres({ croix, suitMenu = false }: { croix: boolean; suitMenu?: boolean }) {
  const barre =
    "absolute inset-x-[3px] top-[11px] h-0.5 rounded-full bg-current transition-[translate,rotate,opacity] duration-200 ease-in-out motion-reduce:transition-none";
  return (
    <span aria-hidden className="relative block size-6">
      <span
        className={cn(
          barre,
          croix ? "rotate-45" : "-translate-y-1.5",
          suitMenu &&
            "group-data-ending-style/menu:-translate-y-1.5 group-data-ending-style/menu:rotate-0 group-data-starting-style/menu:-translate-y-1.5 group-data-starting-style/menu:rotate-0"
        )}
      />
      <span
        className={cn(barre, croix && "opacity-0", suitMenu && "group-data-ending-style/menu:opacity-100 group-data-starting-style/menu:opacity-100")}
      />
      <span
        className={cn(
          barre,
          croix ? "-rotate-45" : "translate-y-1.5",
          suitMenu &&
            "group-data-ending-style/menu:translate-y-1.5 group-data-ending-style/menu:rotate-0 group-data-starting-style/menu:translate-y-1.5 group-data-starting-style/menu:rotate-0"
        )}
      />
    </span>
  );
}
