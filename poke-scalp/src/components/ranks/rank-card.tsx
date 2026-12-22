import type { CSSProperties } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { formatEuro } from "@/lib/format";
import { RANKS, rankDe } from "@/lib/ranks";
import { dashboardService } from "@/server/services/dashboard.service";
import { requireUser } from "@/server/services/user.service";
import { RankBarre, RankLogo } from "./rank-visuel";

export const NIVEAUX_HREF = "/profil/niveaux";

// Encadré du profil et de l'accueil : niveau actuel, dans sa couleur, et bénéfice par rapport au niveau suivant.
export async function RankCard() {
  await requireUser();
  const { benefice } = await dashboardService.depuisLeDebut();
  const { numero, actuel, suivant } = rankDe(benefice);
  const couleur = actuel?.couleur ?? "var(--primary)";

  return (
    <Link
      href={NIVEAUX_HREF}
      style={{ "--rank": couleur } as CSSProperties}
      className="group flex items-center gap-4 rounded-2xl border border-(--rank)/50 bg-card bg-linear-to-br from-(--rank)/25 via-(--rank)/5 to-transparent p-4 shadow-[0_0_28px_-10px_var(--rank)] transition-colors outline-none hover:border-(--rank) focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-5"
    >
      {actuel ? (
        <RankLogo rank={actuel} className="size-24 drop-shadow-[0_4px_12px_rgb(0_0_0/0.5)] sm:size-28" />
      ) : (
        // Pas encore de niveau : le premier à décrocher, en gris.
        <RankLogo rank={RANKS[0]} className="size-24 opacity-40 grayscale sm:size-28" />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex items-start justify-between gap-2">
          <span>
            <span className="block text-xs font-medium text-muted-foreground">
              {actuel ? `Niveau ${numero} / ${RANKS.length}` : "Pas encore de niveau"}
            </span>
            <span className="block text-xl font-bold text-(--rank)">{actuel?.nom ?? "Non classé"}</span>
          </span>
          <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </span>
        <RankBarre
          benefice={benefice}
          seuil={suivant?.seuil ?? RANKS[RANKS.length - 1].seuil}
          couleur="var(--rank)"
          label={suivant ? `Progression vers ${suivant.nom}` : "Dernier niveau atteint"}
          className="h-3"
        />
        <span className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
          <span className="tabular-nums">
            <span className="font-semibold text-foreground">{formatEuro(benefice)}</span>
            {suivant && ` / ${formatEuro(suivant.seuil)}`}
          </span>
          <span>{suivant ? `Prochain : ${suivant.nom}` : "Niveau max atteint 🏆"}</span>
        </span>
      </span>
    </Link>
  );
}
