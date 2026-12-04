"use client";

import { useState } from "react";
import { MenuIcon } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

// Barre du haut sur mobile, avec le menu burger à droite.
export function MobileHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur lg:hidden">
      <Logo />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          aria-label="Ouvrir le menu"
          className="flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-accent"
        >
          <MenuIcon className="size-5" />
        </SheetTrigger>
        <SheetContent side="right" className="w-72 gap-6 bg-sidebar p-4">
          <SheetTitle className="px-2 pt-2">Menu</SheetTitle>
          {/* le menu se ferme quand on choisit une page */}
          <NavLinks onNavigate={() => setOpen(false)} />
          <div className="mt-auto">
            <SignOutButton />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
