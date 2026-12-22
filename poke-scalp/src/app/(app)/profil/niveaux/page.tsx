import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { RankBarre, RankLogo } from "@/components/ranks/rank-visuel";
import { formatEuro } from "@/lib/format";
import { RANKS, type Rank, rankDe } from "@/lib/ranks";
import { cn } from "@/lib/utils";
import { dashboardService } from "@/server/services/dashboard.service";
import { requireUser } from "@/server/services/user.service";

const GRILLE = "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4";

// Planche des niveaux, ouverte depuis l'encadré du profil.
export default function NiveauxPage() {
  return (
    <div className="max-w-5xl">
      <PageHeader title="Niveaux" description="Ton bénéfice total, scalp et collection ensemble, te fait monter de niveau." />
      <Suspense
        fallback={
          <div className={GRILLE} aria-busy="true" aria-label="Chargement">
            {RANKS.map((r) => (
              <Skeleton key={r.cle} className="h-56 rounded-2xl" />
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
  const benefice = await dashboardService.beneficeTotal();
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
        "flex flex-col items-center rounded-2xl border border-border bg-card p-4 text-center",
        actuel && "border-(--rank)/70 bg-linear-to-b from-(--rank)/20 to-transparent shadow-[0_0_28px_-10px_var(--rank)]"
      )}
    >
      <RankLogo rank={rank} className="size-28 sm:size-32" />
      <p className="mt-3 font-semibold">
        {numero}. {rank.nom}
      </p>
      <p className="text-sm text-muted-foreground tabular-nums">{rank.seuil.toLocaleString("fr-FR")} €</p>
      <div className="mt-3 flex h-8 w-full flex-col items-center justify-center gap-1.5">
        {acquis ? (
          <p className="flex items-center gap-1 text-sm font-semibold text-(--rank)">
            <CheckIcon aria-hidden className="size-4" />
            Acquis
          </p>
        ) : (
          <>
            <RankBarre benefice={benefice} seuil={rank.seuil} couleur="var(--rank)" label={`Progression vers ${rank.nom}`} className="h-1.5 w-full" />
            <p className="text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
              {formatEuro(benefice)} / {formatEuro(rank.seuil)}
            </p>
          </>
        )}
      </div>
    </li>
  );
}
