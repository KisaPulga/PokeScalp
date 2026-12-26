"use client";

import { useState, type ReactNode } from "react";
import { CircleUserRoundIcon, MenuIcon } from "lucide-react";
import { MENU_ITEMS, NAV_ITEMS } from "@/lib/navigation";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { NewOperationButton } from "./new-operation-button";
import { SignOutButton } from "./sign-out-button";

// Barre du haut sur mobile : logo, et à droite le menu du compte (Blocs, Profil, Guide débutant, Admin, déconnexion).
// Les pages courantes sont dans la barre d'onglets du bas (MobileTabBar). Écran très bas (variante `bas`) : cette barre
// disparaît, et le menu devient un menu burger avec l'ajout et toutes les pages.
// adminLink : onglet Admin (rendu côté serveur, seulement pour les administrateurs).
export function MobileHeader({ adminLink }: { adminLink?: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-14 bas:h-12 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur lg:hidden">
      <Logo />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          aria-label="Ouvrir le menu"
          className="flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-accent"
        >
          <CircleUserRoundIcon className="size-6 bas:hidden" />
          <MenuIcon className="hidden size-6 bas:block" />
        </SheetTrigger>
        <SheetContent side="right" className="w-72 gap-6 overflow-y-auto bg-sidebar p-4 bas:gap-3">
          <SheetTitle className="px-2 pt-2">
            <span className="bas:hidden">Mon compte</span>
            <span className="hidden bas:inline">Menu</span>
          </SheetTitle>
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
          <div className="mt-auto">
            <SignOutButton />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
