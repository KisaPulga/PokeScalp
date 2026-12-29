"use client";

import type { ReactNode } from "react";
import dynamic from "next/dynamic";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApresAffichage } from "@/hooks/use-apres-affichage";
import { formatEuro, formatEuroSigne } from "@/lib/format";
import type { PointStat } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { COULEURS, couleurMontant } from "./couleurs";

// Le graphique est lourd : les chiffres s'affichent sans l'attendre.
const Graphe = dynamic(() => import("./evolution-graphe").then((m) => m.EvolutionGraphe), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

const SERIES = [
  { key: "depenses", label: "Dépenses", color: COULEURS.depenses },
  { key: "ventes", label: "Ventes", color: COULEURS.ventes },
  { key: "benefice", label: "Bénéfice", color: COULEURS.benefice },
] as const;

const HAUTEUR = 280;

// Évolution sur la période, en un seul graphique (un seul axe, en euros) : dépenses, ventes et bénéfice
// en colonnes côte à côte (le bénéfice descend sous la ligne du zéro quand il est négatif).
// option : réglage du graphique, sous son titre (ex. avec ou sans Random).
export function EvolutionCharts({
  points,
  description,
  option = null,
}: {
  points: PointStat[];
  description: string;
  option?: ReactNode;
}) {
  const visible = useApresAffichage();
  return (
    <div className="flex flex-col gap-4">
      <Card className="gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-medium">Dépenses, ventes et bénéfice</h2>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
          <ul className="flex gap-4 text-xs text-muted-foreground" aria-label="Légende">
            {SERIES.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
                {s.label}
              </li>
            ))}
          </ul>
        </div>
        {option}
        <div style={{ height: HAUTEUR }} role="img" aria-label="Graphique des dépenses, des ventes et du bénéfice par période">
          {visible ? <Graphe points={points} /> : <Skeleton className="size-full" />}
        </div>
      </Card>

      <details className="rounded-xl border border-border px-4 py-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground select-none hover:text-foreground">
          Voir les données en tableau
        </summary>
        <Table className="mt-3">
          <TableHeader>
            <TableRow>
              <TableHead>Période</TableHead>
              <TableHead className="text-right">Dépenses</TableHead>
              <TableHead className="text-right">Ventes</TableHead>
              <TableHead className="text-right">Bénéfice</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {points.map((p) => (
              <TableRow key={p.cle}>
                <TableCell>{p.label}</TableCell>
                <TableCell className={cn("text-right tabular-nums", couleurMontant("depenses", p.depenses))}>
                  {formatEuro(p.depenses)}
                </TableCell>
                <TableCell className={cn("text-right tabular-nums", couleurMontant("ventes", p.ventes))}>
                  {formatEuro(p.ventes)}
                </TableCell>
                <TableCell className={cn("text-right tabular-nums", couleurMontant("benefice", p.benefice))}>
                  {formatEuroSigne(p.benefice)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </details>
    </div>
  );
}
