"use client";

import Image from "next/image";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRightIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { noterMessageVu } from "@/lib/notifications";
import { terminerLogoAction } from "@/server/actions/user.action";

const ETAPES = [
  "Supprime l'ancien raccourci de ton écran d'accueil.",
  "Ouvre poke-scalp.vercel.app dans Safari.",
  "Touche Partager, puis « Sur l'écran d'accueil ».",
];

// Anciens comptes : le logo a changé, mais l'iPhone garde l'ancienne icône tant que le raccourci n'est pas refait.
// Revient sur l'accueil tant que « C'est fait ! » n'a pas été touché.
export function NouveauLogo() {
  const pathname = usePathname();
  const [fini, setFini] = useState(false);
  if (fini || pathname !== "/main") return null;

  const terminer = () => {
    setFini(true);
    noterMessageVu();
    // Échec (réseau) : sans gravité, le message sera simplement réaffiché.
    terminerLogoAction().catch(() => {});
  };

  return (
    <AlertDialog open>
      <AlertDialogContent voile="bg-black/75 supports-backdrop-filter:backdrop-blur-none">
        <div className="flex items-center justify-center gap-4 pt-2">
          <Image src="/icons/ancien-logo.png" alt="Ancien logo" width={72} height={72} unoptimized className="size-18 rounded-2xl opacity-60 ring-1 ring-border" />
          <ArrowRightIcon aria-hidden className="size-7 shrink-0 text-primary" />
          <Image src="/icons/icon-192.png" alt="Nouveau logo" width={72} height={72} unoptimized className="size-18 rounded-2xl ring-2 ring-primary" />
        </div>
        <AlertDialogHeader>
          <AlertDialogTitle>Le logo de PokeScalp a changé !</AlertDialogTitle>
          <AlertDialogDescription>Pour avoir la nouvelle icône, refais ton raccourci. Tes données ne bougent pas.</AlertDialogDescription>
        </AlertDialogHeader>
        <ol className="flex flex-col gap-3 text-sm">
          {ETAPES.map((etape, i) => (
            <li key={etape} className="flex items-start gap-3">
              <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <span className="pt-0.5">{etape}</span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted-foreground">Pas de raccourci ? Touche juste le bouton.</p>
        <AlertDialogFooter>
          <AlertDialogAction onClick={terminer}>C&apos;est fait !</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
