"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { SwordsIcon, XIcon } from "lucide-react";
import { RankLogo } from "@/components/ranks/rank-visuel";
import { Button, buttonVariants } from "@/components/ui/button";
import { RANKS } from "@/lib/ranks";
import { cn } from "@/lib/utils";

const CLE = "pokescalp:annonce-duel";
const combattant = (cle: string) => RANKS.find((r) => r.cle === cle) ?? RANKS[0];

function dejaVue(): boolean {
  try {
    return localStorage.getItem(CLE) !== null;
  } catch {
    return false;
  }
}
function noterVue() {
  try {
    localStorage.setItem(CLE, "1");
  } catch {}
}
const sansAbonnement = () => () => {};

// Accueil : annonce du mode duel, une fois par appareil. Elle disparaît avec la croix ou après « Découvrir ».
export function AnnonceDuel() {
  // Cachée tant que le navigateur n'a pas répondu : pas d'apparition éclair pour ceux qui l'ont déjà fermée.
  const vue = useSyncExternalStore(sansAbonnement, dejaVue, () => true);
  const [fermee, setFermee] = useState(false);
  if (vue || fermee) return null;

  const fermer = () => {
    noterVue();
    setFermee(true);
  };

  return (
    <section
      aria-labelledby="annonce-duel"
      className="relative flex animate-in flex-col items-center gap-4 overflow-hidden rounded-2xl border border-primary/60 bg-card bg-[radial-gradient(circle_at_12%_0%,--alpha(#fa8a22/28%),transparent_55%),radial-gradient(circle_at_88%_0%,--alpha(#d95cf5/28%),transparent_55%)] p-4 text-center shadow-[0_0_28px_-10px_var(--primary)] duration-300 fade-in sm:flex-row sm:p-5 sm:text-left"
    >
      <div aria-hidden className="flex items-center gap-3">
        <RankLogo rank={combattant("dracaufeu")} className="size-20 drop-shadow-[0_4px_12px_rgb(0_0_0/0.5)]" />
        <span className="fond-or flex size-11 shrink-0 items-center justify-center rounded-full text-primary-foreground shadow-[0_0_18px_-2px_var(--or-vif)]">
          <SwordsIcon className="size-6" />
        </span>
        <RankLogo rank={combattant("mewtwo")} className="size-20 drop-shadow-[0_4px_12px_rgb(0_0_0/0.5)]" />
      </div>
      <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
        <div>
          <h2 id="annonce-duel" className="text-lg font-semibold">
            Découvre le nouveau <span className="texte-or whitespace-nowrap">mode duel</span>
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Compare tes statistiques avec celles de tes amis.</p>
        </div>
        {/* Seulement notée : l'annonce ne saute pas pendant que la page des amis s'ouvre. */}
        <Link href="/amis" prefetch onClick={noterVue} className={cn(buttonVariants({ variant: "or", size: "lg" }), "h-11 sm:w-fit sm:px-6")}>
          Découvrir
        </Link>
      </div>
      <Button
        variant="ghost"
        className="absolute top-1.5 right-1.5 size-11 text-muted-foreground"
        aria-label="Fermer l'annonce"
        onClick={fermer}
      >
        <XIcon className="size-5" />
      </Button>
    </section>
  );
}
