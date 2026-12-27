"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { BookOpenIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { terminerVisiteAction } from "@/server/actions/user.action";
import { Projecteur } from "./projecteur";

// Sur l'accueil, la personne est emmenée au guide ; dans le guide, une fenêtre termine la visite.
// Tant qu'il n'a pas touché « J'ai compris », la visite reprend à son prochain passage sur l'accueil.
export function VisiteGuide() {
  const pathname = usePathname();
  const [finie, setFinie] = useState(false);

  if (finie) return null;
  if (pathname === "/main") return <Projecteur />;
  if (pathname !== "/guide") return null;

  const terminer = () => {
    setFinie(true);
    // Échec (réseau) : sans gravité, la visite sera simplement reproposée.
    terminerVisiteAction().catch(() => {});
  };

  return (
    <AlertDialog open>
      {/* Même voile noir que sur l'accueil (projecteur.tsx), à la place du flou habituel des fenêtres. */}
      <AlertDialogContent voile="bg-black/75 supports-backdrop-filter:backdrop-blur-none">
        <AlertDialogHeader>
          <BookOpenIcon aria-hidden className="mx-auto mb-1 size-8 sm:mx-0 text-primary" />
          <AlertDialogTitle>Tout est expliqué ici</AlertDialogTitle>
          <AlertDialogDescription>
            Touche une partie pour l&apos;ouvrir. Tu peux revenir dans le guide quand tu veux, depuis le menu.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={terminer}>J&apos;ai compris</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
