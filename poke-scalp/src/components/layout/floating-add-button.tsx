"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { NEW_OPERATION_HREF } from "@/lib/navigation";

// Bouton flottant "+" (mobile uniquement), masqué sur le formulaire lui-même.
export function FloatingAddButton() {
  const pathname = usePathname();
  if (pathname === NEW_OPERATION_HREF) return null;

  return (
    <Link
      href={NEW_OPERATION_HREF}
      aria-label="Ajouter une opération"
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform active:scale-95 lg:hidden"
    >
      <PlusIcon className="size-6" />
    </Link>
  );
}
