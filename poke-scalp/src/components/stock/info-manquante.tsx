"use client";

import { Suspense, use } from "react";
import { CircleAlertIcon } from "lucide-react";
import { type InfosManquantes, TEXTE_INFO, infoDeLigne } from "@/lib/info-manquante";
import type { LotStock } from "@/lib/stock";
import { cn } from "@/lib/utils";

type Props = { lots: LotStock[]; infos: Promise<InfosManquantes> };

// Point d'exclamation d'une tuile : il manque une info pour chercher le prix. Il arrive après le stock, sans le retarder.
export function IconeInfoManquante({ className, ...props }: Props & { className?: string }) {
  return (
    <Suspense fallback={null}>
      <Icone className={className} {...props} />
    </Suspense>
  );
}

function Icone({ lots, infos, className }: Props & { className?: string }) {
  if (!infoDeLigne(lots, use(infos))) return null;
  return (
    <span className={cn("shrink-0 text-alerte", className)}>
      <CircleAlertIcon aria-hidden className="size-4" />
      <span className="sr-only">Info manquante pour chercher le prix</span>
    </span>
  );
}

// Dans le détail de l'article : ce qu'il manque, et comment le compléter.
export function TexteInfoManquante(props: Props) {
  return (
    <Suspense fallback={null}>
      <Texte {...props} />
    </Suspense>
  );
}

function Texte({ lots, infos }: Props) {
  const info = infoDeLigne(lots, use(infos));
  if (!info) return null;
  return (
    <p className="flex gap-2 rounded-lg border border-alerte/50 bg-alerte/10 p-3 text-sm">
      <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-alerte" />
      <span>
        <b className="font-semibold">Prix impossible à chercher.</b> {TEXTE_INFO[info]}
      </span>
    </p>
  );
}
