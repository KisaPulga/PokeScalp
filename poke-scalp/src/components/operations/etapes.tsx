import type { Ref } from "react";
import { cn } from "@/lib/utils";

export const ETAPES = 3;

// En-tête de l'ajout : la barre d'avancement et la question de l'étape (0, 1 ou 2).
export function EnteteEtape({ etape, titre, ref }: { etape: number; titre: string; ref?: Ref<HTMLHeadingElement> }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-1.5" role="img" aria-label={`Étape ${etape + 1} sur ${ETAPES}`}>
        {Array.from({ length: ETAPES }, (_, i) => (
          <span key={i} className={cn("h-1.5 flex-1 rounded-full bg-muted transition-colors", i <= etape && "bg-primary")} />
        ))}
      </div>
      <h1 ref={ref} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">
        {titre}
      </h1>
    </div>
  );
}
