"use client";

import { useState, type ReactNode } from "react";
import { CircleUserRoundIcon } from "lucide-react";
import { MENU_ITEMS } from "@/lib/navigation";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "./logo";
import { NavLinks, WidgetsNavLink } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

// Barre du haut sur mobile : logo, et à droite le menu du compte (Blocs, Profil, Admin, Widgets, déconnexion).
// Les pages courantes sont dans la barre d'onglets du bas (MobileTabBar).
// adminLink : onglet Admin (rendu côté serveur, seulement pour les administrateurs).
export function MobileHeader({ adminLink }: { adminLink?: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur lg:hidden">
      <Logo />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          aria-label="Ouvrir le menu du compte"
          className="flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-accent"
        >
          <CircleUserRoundIcon className="size-6" />
        </SheetTrigger>
        <SheetContent side="right" className="w-72 gap-6 bg-sidebar p-4">
          <SheetTitle className="px-2 pt-2">Mon compte</SheetTitle>
          {/* le menu se ferme quand on choisit une page */}
          <div className="flex flex-col gap-1">
            <NavLinks items={MENU_ITEMS} onNavigate={() => setOpen(false)} />
            {/* le clic sur l'onglet Admin remonte ici : le menu se ferme aussi */}
            <div onClick={() => setOpen(false)}>{adminLink}</div>
          </div>
          <div className="mt-auto flex flex-col gap-1">
            <WidgetsNavLink onNavigate={() => setOpen(false)} />
            <SignOutButton />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
