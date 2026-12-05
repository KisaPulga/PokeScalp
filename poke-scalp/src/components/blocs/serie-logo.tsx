"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

// Logo d'une extension ou d'un bloc (images TCGdex, servies telles quelles).
// Sans logo : celui du bloc en filigrane, sinon le nom en texte (aussi si l'image ne se charge pas).
export function SerieLogo({
  logo,
  logoSecours,
  nom,
  className,
  sizes = "200px",
}: {
  logo: string | null;
  logoSecours?: string | null;
  nom: string;
  className?: string;
  sizes?: string;
}) {
  const [enErreur, setEnErreur] = useState<string | null>(null);
  const candidat = logo ?? logoSecours ?? null;
  const src = candidat !== enErreur ? candidat : null;
  const afficheLogo = src !== null && src === logo;
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden", className)}>
      {src ? (
        <Image
          src={src}
          alt={afficheLogo ? nom : ""}
          fill
          unoptimized
          sizes={sizes}
          className={cn("object-contain", !afficheLogo && "opacity-40")}
          onError={() => setEnErreur(src)}
        />
      ) : null}
      {!afficheLogo && (
        <span className="relative line-clamp-2 px-2 text-center text-sm font-bold tracking-tight text-foreground/90 drop-shadow">
          {nom}
        </span>
      )}
    </div>
  );
}

// Petit symbole d'extension (icône), ou son code (ex. PBL).
export function SerieSymbole({ symbole, code }: { symbole: string | null; code: string | null }) {
  if (code) {
    return (
      <span className="rounded border border-border px-1 font-mono text-[10px] leading-4 font-semibold text-muted-foreground">
        {code}
      </span>
    );
  }
  if (!symbole) return null;
  return <Image src={symbole} alt="" width={14} height={14} unoptimized className="size-3.5 object-contain opacity-80" />;
}
