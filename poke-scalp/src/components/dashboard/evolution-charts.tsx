"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatEuro, formatEuroCompact, formatEuroSigne } from "@/lib/format";
import type { PointStat } from "@/lib/stats";
import { cn } from "@/lib/utils";

// Couleurs en dur : les attributs SVG (fill) ne lisent pas toujours les variables CSS.
// Dépenses en rouge, ventes en vert (mêmes teintes que perte / gain de l'app).
const ROUGE = "#f0524e";
const VERT = "#34c77b";
export const COULEURS = { depenses: ROUGE, ventes: VERT, gain: VERT, perte: ROUGE } as const;

const SERIES = [
  { key: "depenses", label: "Dépenses", color: COULEURS.depenses },
  { key: "ventes", label: "Ventes", color: COULEURS.ventes },
] as const;

const AXE = { fill: "var(--muted-foreground)", fontSize: 12 };
const HAUTEUR = 240;

type TooltipProps = {
  active?: boolean;
  label?: ReactNode;
  payload?: readonly { dataKey?: unknown; value?: unknown; color?: string; name?: unknown }[];
};

function InfoBulle({ active, label, payload, signe }: TooltipProps & { signe?: boolean }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{label}</p>
      {payload.map((item) => {
        const value = Number(item.value ?? 0);
        return (
          <p key={String(item.dataKey)} className="flex items-center gap-2 text-muted-foreground">
            {!signe && <span className="size-2.5 rounded-sm" style={{ background: item.color }} />}
            {String(item.name)} :
            <span
              className={cn(
                "font-medium text-foreground tabular-nums",
                signe && value > 0 && "text-success",
                signe && value < 0 && "text-loss"
              )}
            >
              {signe ? formatEuroSigne(value) : formatEuro(value)}
            </span>
          </p>
        );
      })}
    </div>
  );
}

type FormeProps = { x?: number; y?: number; width?: number; height?: number; payload?: PointStat };

// Barre du bénéfice : vert au-dessus de zéro, rouge en dessous, coins arrondis côté valeur.
function BarreBenefice({ x = 0, y = 0, width = 0, height = 0, payload }: FormeProps) {
  const valeur = payload?.benefice ?? 0;
  const haut = Math.min(y, y + height);
  const h = Math.abs(height);
  if (valeur === 0 || h < 0.5) return <g />;
  const r = Math.min(4, width / 2, h);
  const bas = haut + h;
  const d =
    valeur > 0
      ? `M${x},${bas} L${x},${haut + r} Q${x},${haut} ${x + r},${haut} L${x + width - r},${haut} Q${x + width},${haut} ${x + width},${haut + r} L${x + width},${bas} Z`
      : `M${x},${haut} L${x + width},${haut} L${x + width},${bas - r} Q${x + width},${bas} ${x + width - r},${bas} L${x + r},${bas} Q${x},${bas} ${x},${bas - r} Z`;
  return <path d={d} fill={valeur > 0 ? COULEURS.gain : COULEURS.perte} />;
}

function Axes() {
  return (
    <>
      <CartesianGrid vertical={false} stroke="var(--border)" />
      <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXE} interval="preserveStartEnd" minTickGap={16} />
      <YAxis tickFormatter={formatEuroCompact} tickLine={false} axisLine={false} tick={AXE} width={64} />
    </>
  );
}

// Évolution sur la période : dépenses et ventes côte à côte, puis bénéfice réalisé.
export function EvolutionCharts({ points, description }: { points: PointStat[]; description: string }) {
  const curseur = { fill: "var(--muted)", opacity: 0.5 };

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card className="gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-medium">Dépenses et ventes</h2>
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
        <div style={{ height: HAUTEUR }} role="img" aria-label="Graphique des dépenses et des ventes par période">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} barGap={2} barCategoryGap="20%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <Axes />
              <Tooltip cursor={curseur} content={(props) => <InfoBulle {...props} />} />
              {SERIES.map((s) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={24} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="gap-3 p-4">
        <div>
          <h2 className="font-medium">Bénéfice réalisé</h2>
          <p className="text-xs text-muted-foreground">Sur les articles vendus liés à un achat, à la date de la vente</p>
        </div>
        <div style={{ height: HAUTEUR }} role="img" aria-label="Graphique du bénéfice réalisé par période">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} barCategoryGap="20%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <Axes />
              <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
              <Tooltip cursor={curseur} content={(props) => <InfoBulle {...props} signe />} />
              <Bar dataKey="benefice" name="Bénéfice" maxBarSize={24} shape={(props: FormeProps) => <BarreBenefice {...props} />} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <details className="rounded-xl border border-border px-4 py-3 text-sm xl:col-span-2">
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
                <TableCell className="text-right tabular-nums">{formatEuro(p.depenses)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatEuro(p.ventes)}</TableCell>
                <TableCell
                  className={cn("text-right tabular-nums", p.benefice > 0 && "text-success", p.benefice < 0 && "text-loss")}
                >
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
