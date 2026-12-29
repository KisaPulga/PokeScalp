"use client";

import dynamic from "next/dynamic";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApresAffichage } from "@/hooks/use-apres-affichage";
import { type PointValeur, coutTotal, couleurCote } from "@/lib/cote";
import { arrondi } from "@/lib/fifo";
import { formatEuro, formatEuroSigne } from "@/lib/format";
import { cn } from "@/lib/utils";

// Le graphique est lourd : chargé après la page.
const Courbe = dynamic(() => import("./courbe-collection").then((m) => m.CourbeCollection), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

// Valeur de la collection dans le temps (au prix d'achat, puis au prix du marché dès le premier relevé), et ce qu'elle a
// coûté.
export function ValeurCollection({ points }: { points: PointValeur[] }) {
  const visible = useApresAffichage();
  const { valeur, ouvert } = points[points.length - 1];
  const cout = coutTotal(points[points.length - 1]);
  const premierPrix = points.some((p) => p.avec_prix);
  return (
    <Card className="gap-4 rounded-2xl p-4 sm:p-5">
      <div>
        <h2 className="text-sm text-muted-foreground">Valeur de ma collection</h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-semibold tabular-nums">{formatEuro(valeur)}</span>
          {premierPrix && (
            <span className={cn("text-sm font-medium tabular-nums", couleurCote(valeur, cout))}>
              {formatEuroSigne(arrondi(valeur - cout))}
            </span>
          )}
        </p>
        {premierPrix ? (
          <>
            <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">Coût total : {formatEuro(cout)}</p>
            {ouvert > 0 && (
              <p className="mt-0.5 text-[0.6875rem] text-muted-foreground tabular-nums">
                dont {formatEuro(ouvert)} pour tes cartes de booster
              </p>
            )}
          </>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Au prix d&apos;achat, en attendant les premiers prix du marché.</p>
        )}
      </div>
      <ul className="flex gap-4 text-xs text-muted-foreground" aria-label="Légende">
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-primary" />
          Valeur
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-muted-foreground" />
          Coût total
        </li>
      </ul>
      <div className="h-52" role="img" aria-label="Courbe de la valeur de la collection">
        {visible ? <Courbe points={points} /> : <Skeleton className="size-full" />}
      </div>
    </Card>
  );
}
