"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

// Photo d'un article, la plus grande possible dans son cadre (que le parent positionne et dimensionne),
// sans déformation. Les cartes TCGdex sont détourées ; les photos TCGplayer et celles des utilisateurs
// ont un fond : coins arrondis.
// Une image qui ne se charge pas disparaît simplement.
export function ArticlePhoto({ url, alt = "", className }: { url: string; alt?: string; className?: string }) {
  const [enErreur, setEnErreur] = useState<string | null>(null);
  if (enErreur === url) return null;
  const detouree = url.startsWith("https://assets.tcgdex.net/");
  return (
    <span className={cn("pointer-events-none absolute inset-0 flex items-end justify-end", className)}>
      <Image
        src={url}
        alt={alt}
        width={400}
        height={560}
        unoptimized
        className={cn(
          "h-auto max-h-full w-auto max-w-full object-contain",
          detouree ? "rounded-[4%] drop-shadow-md" : "rounded-lg"
        )}
        onError={() => setEnErreur(url)}
      />
    </span>
  );
}
