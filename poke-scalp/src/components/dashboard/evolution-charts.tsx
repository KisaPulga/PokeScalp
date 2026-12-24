"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatEuro, formatEuroCompact, formatEuroSigne } from "@/lib/format";
import type { PointStat } from "@/lib/stats";
import { cn } from "@/lib/utils";

// Couleurs en dur : les attributs SVG (fill) ne lisent pas toujours les variables CSS.
// Dépenses en rouge, ventes en rose, bénéfice en vert (palette vérifiée sur le fond sombre, daltonisme compris).
export const COULEURS = { depenses: "#f0524e", ventes: "#ff3db8", benefice: "#10b981" } as const;

const SERIES = [
  { key: "depenses", label: "Dépenses", color: COULEURS.depenses },
  { key: "ventes", label: "Ventes", color: COULEURS.ventes },
  { key: "benefice", label: "Bénéfice", color: COULEURS.benefice },
] as const;

const AXE = { fill: "var(--muted-foreground)", fontSize: 12 };
const HAUTEUR = 280;

type TooltipProps = {
  active?: boolean;
  label?: ReactNode;
  payload?: readonly { dataKey?: unknown; value?: unknown; color?: string; name?: unknown }[];
};

// Texte d'un montant : blanc à 0 ; sinon rouge (dépenses), rose (ventes), vert ou rouge (bénéfice).
function couleurMontant(cle: string, valeur: number): string | false {
  if (valeur === 0) return false;
  if (cle === "depenses") return "text-loss";
  if (cle === "ventes") return "text-vente";
  return valeur > 0 ? "text-success" : "text-loss";
}

function InfoBulle({ active, label, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{label}</p>
      {payload.map((item) => {
        const cle = String(item.dataKey);
        const value = Number(item.value ?? 0);
        return (
          <p key={cle} className="flex items-center gap-2 text-muted-foreground">
            <span className="size-2.5 rounded-sm" style={{ background: item.color }} />
            {String(item.name)} :
            <span className={cn("font-medium text-foreground tabular-nums", couleurMontant(cle, value))}>
              {cle === "benefice" ? formatEuroSigne(value) : formatEuro(value)}
            </span>
          </p>
        );
      })}
    </div>
  );
}

type FormeProps = { x?: number; y?: number; width?: number; height?: number; value?: number | number[] };

// Barre du bénéfice : vers le haut s'il est positif, sous la ligne du zéro s'il est négatif (coins arrondis
// côté valeur). Toujours en vert : le rouge est réservé aux dépenses, le signe se lit à la position.
function BarreBenefice({ x = 0, y = 0, width = 0, height = 0, value }: FormeProps) {
  const valeur = Array.isArray(value) ? value[1] - value[0] : (value ?? 0);
  const haut = Math.min(y, y + height);
  const h = Math.abs(height);
  if (valeur === 0 || h < 0.5) return <g />;
  const r = Math.min(4, width / 2, h);
  const bas = haut + h;
  const d =
    valeur > 0
      ? `M${x},${bas} L${x},${haut + r} Q${x},${haut} ${x + r},${haut} L${x + width - r},${haut} Q${x + width},${haut} ${x + width},${haut + r} L${x + width},${bas} Z`
      : `M${x},${haut} L${x + width},${haut} L${x + width},${bas - r} Q${x + width},${bas} ${x + width - r},${bas} L${x + r},${bas} Q${x},${bas} ${x},${bas - r} Z`;
  return <path d={d} fill={COULEURS.benefice} />;
}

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
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} barGap={2} barCategoryGap="15%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXE} interval="preserveStartEnd" minTickGap={16} />
              <YAxis tickFormatter={formatEuroCompact} tickLine={false} axisLine={false} tick={AXE} width={64} />
              <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
              <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={(props) => <InfoBulle {...props} />} />
              <Bar dataKey="depenses" name="Dépenses" fill={COULEURS.depenses} radius={[4, 4, 0, 0]} maxBarSize={24} />
              <Bar dataKey="ventes" name="Ventes" fill={COULEURS.ventes} radius={[4, 4, 0, 0]} maxBarSize={24} />
              <Bar
                dataKey="benefice"
                name="Bénéfice"
                fill={COULEURS.benefice}
                maxBarSize={24}
                shape={(props: FormeProps) => <BarreBenefice {...props} />}
              />
            </BarChart>
          </ResponsiveContainer>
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
