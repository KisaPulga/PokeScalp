import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { RankBarre, RankLogo } from "@/components/ranks/rank-visuel";
import { RANKS, type Rank, rankDe } from "@/lib/ranks";
import { cn } from "@/lib/utils";
import { dashboardService } from "@/server/services/dashboard.service";
import { requireUser } from "@/server/services/user.service";

const GRILLE = "grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-4";

// Euros entiers, sans arrondir au-dessus : les cartes sont étroites sur téléphone (9,99 € -> « 9 »).
const entier = (montant: number) => (Math.trunc(montant) || 0).toLocaleString("fr-FR");

// Planche des niveaux, ouverte depuis l'encadré du profil.
export default function NiveauxPage() {
  return (
    <div className="max-w-5xl">
      <PageHeader title="Niveaux" description="Ton bénéfice total, scalp et collection ensemble, te fait monter de niveau." />
      <Suspense
        fallback={
          <div className={GRILLE} aria-busy="true" aria-label="Chargement">
            {RANKS.map((r) => (
              <Skeleton key={r.cle} className="h-44 rounded-2xl sm:h-56" />
            ))}
          </div>
        }
      >
        <Niveaux />
      </Suspense>
      <Link href="/profil" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-6 h-11 w-full sm:w-fit sm:px-4")}>
        <ArrowLeftIcon />
        Retour au profil
      </Link>
    </div>
  );
}

async function Niveaux() {
  await connection();
  await requireUser();
  const { benefice } = await dashboardService.depuisLeDebut();
  const { numero } = rankDe(benefice);
  return (
    <ol className={GRILLE}>
      {RANKS.map((rank, i) => (
        <Niveau key={rank.cle} rank={rank} numero={i + 1} benefice={benefice} acquis={i < numero} actuel={i === numero - 1} />
      ))}
    </ol>
  );
}

function Niveau({
  rank,
  numero,
  benefice,
  acquis,
  actuel,
}: {
  rank: Rank;
  numero: number;
  benefice: number;
  acquis: boolean;
  actuel: boolean;
}) {
  return (
    <li
      aria-current={actuel ? "step" : undefined}
      style={{ "--rank": rank.couleur } as CSSProperties}
      className={cn(
        "flex flex-col items-center rounded-2xl border border-border bg-card px-2 py-3 text-center sm:p-4",
        actuel && "border-(--rank)/70 bg-linear-to-b from-(--rank)/20 to-transparent shadow-[0_0_28px_-10px_var(--rank)]"
      )}
    >
      <RankLogo rank={rank} className="size-20 sm:size-32" />
      <p className="mt-2 text-[13px] leading-tight font-semibold sm:mt-3 sm:text-base">
        {numero}. {rank.nom}
      </p>
      <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">{entier(rank.seuil)} €</p>
      <div className="mt-2 flex h-8 w-full flex-col items-center justify-center gap-1.5">
        {acquis ? (
          <p className="flex items-center gap-1 text-xs font-semibold text-(--rank) sm:text-sm">
            <CheckIcon aria-hidden className="size-4" />
            Acquis
          </p>
        ) : (
          <>
            <RankBarre benefice={benefice} seuil={rank.seuil} couleur="var(--rank)" label={`Progression vers ${rank.nom}`} className="h-1.5 w-full" />
            <p className="text-[10px] whitespace-nowrap sm:text-[11px] text-muted-foreground tabular-nums">
              {entier(benefice)} / {entier(rank.seuil)} €
            </p>
          </>
        )}
      </div>
    </li>
  );
}
