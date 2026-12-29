"use client";

import dynamic from "next/dynamic";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { couleurCote, type PointValeur } from "@/lib/cote";
import { arrondi } from "@/lib/fifo";
import { formatDate, formatEuro, formatEuroSigne } from "@/lib/format";
import { cn } from "@/lib/utils";

// Le graphique est lourd : chargé après la page.
const Courbe = dynamic(() => import("./courbe-collection").then((m) => m.CourbeCollection), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

// Valeur de la collection dans le temps : au prix d'achat, puis au prix du marché dès le premier relevé.
export function ValeurCollection({ points }: { points: PointValeur[] }) {
  const { valeur, achat, ouvert } = points[points.length - 1];
  // Gain réel : les articles ouverts dont viennent les cartes de booster sont aussi payés.
  const paye = arrondi(achat + ouvert);
  const premierPrix = points.find((p) => p.avec_prix)?.jour ?? null;
  return (
    <Card className="gap-4 rounded-2xl p-4 sm:p-5">
      <div>
        <h2 className="text-sm text-muted-foreground">Valeur de ma collection</h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-semibold tabular-nums">{formatEuro(valeur)}</span>
          {premierPrix && (
            <span className={cn("text-sm font-medium tabular-nums", couleurCote(valeur, paye))}>
              {formatEuroSigne(arrondi(valeur - paye))}
            </span>
          )}
        </p>
        {premierPrix && (
          <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">Prix d&apos;achat : {formatEuro(achat)}</p>
        )}
        {premierPrix && ouvert > 0 && (
          <p className="text-sm text-muted-foreground tabular-nums">Ouvert pour tes cartes de booster : {formatEuro(ouvert)}</p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          {premierPrix
            ? `Au prix du marché depuis le ${formatDate(premierPrix)}, au prix d'achat avant. Un article sans prix compte à son prix d'achat.${ouvert > 0 ? " Le gain enlève aussi ce que tu as ouvert." : ""}`
            : "Au prix d'achat, en attendant les premiers prix du marché."}
        </p>
      </div>
      <ul className="flex gap-4 text-xs text-muted-foreground" aria-label="Légende">
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-primary" />
          Valeur
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-muted-foreground" />
          Prix d&apos;achat
        </li>
      </ul>
      <div className="h-52" role="img" aria-label="Courbe de la valeur de la collection">
        <Courbe points={points} />
      </div>
    </Card>
  );
}
