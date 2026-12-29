"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatEuro, formatEuroCompact, formatEuroSigne } from "@/lib/format";
import type { PointStat } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { COULEURS, couleurMontant } from "./couleurs";

const AXE = { fill: "var(--muted-foreground)", fontSize: 12 };

type TooltipProps = {
  active?: boolean;
  label?: ReactNode;
  payload?: readonly { dataKey?: unknown; value?: unknown; color?: string; name?: unknown }[];
};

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

// Colonnes dépenses / ventes / bénéfice. Dans son propre fichier : chargé après le reste du dashboard.
export function EvolutionGraphe({ points }: { points: PointStat[] }) {
  return (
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
  );
}
