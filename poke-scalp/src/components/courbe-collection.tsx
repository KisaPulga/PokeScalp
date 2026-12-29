"use client";

import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PointValeur } from "@/lib/cote";
import { formatDate, formatEuro, formatEuroCompact, formatMois } from "@/lib/format";

const AXE = { fill: "var(--muted-foreground)", fontSize: 12 };
const JOUR_MS = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

// Le 1er de chaque mois entre deux dates : un même mois n'est jamais écrit deux fois.
function debutsDeMois(debut: number, fin: number): number[] {
  const d = new Date(debut);
  const dates: number[] = [];
  for (let m = d.getUTCMonth() + 1; Date.UTC(d.getUTCFullYear(), m, 1) <= fin; m++) dates.push(Date.UTC(d.getUTCFullYear(), m, 1));
  return dates;
}

type BulleProps = { active?: boolean; payload?: readonly { payload?: PointValeur }[] };

function InfoBulle({ active, payload }: BulleProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{formatDate(point.jour)}</p>
      <p className="text-muted-foreground">
        Valeur : <span className="font-medium text-foreground tabular-nums">{formatEuro(point.valeur)}</span>
      </p>
      <p className="text-muted-foreground">
        Prix d&apos;achat : <span className="font-medium text-foreground tabular-nums">{formatEuro(point.achat)}</span>
      </p>
      {point.ouvert > 0 && (
        <p className="text-muted-foreground">
          Ouvert : <span className="font-medium text-foreground tabular-nums">{formatEuro(point.ouvert)}</span>
        </p>
      )}
    </div>
  );
}

// En escalier : la valeur ne change que les jours d'achat, de vente ou de nouveau prix.
export function CourbeCollection({ points }: { points: PointValeur[] }) {
  const donnees = points.map((p) => ({ ...p, t: Date.parse(p.jour) }));
  const duree = donnees[donnees.length - 1].t - donnees[0].t;
  // Moins de trois mois : le jour ; au-delà : le mois.
  const parMois = duree >= 90 * JOUR_MS;
  const dateAxe = (t: number) => (parMois ? formatMois(iso(t)) : formatDate(iso(t)).replace(/ \d{4}$/, ""));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={donnees} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          ticks={parMois ? debutsDeMois(donnees[0].t, donnees[donnees.length - 1].t) : undefined}
          tickFormatter={dateAxe}
          tickLine={false}
          axisLine={false}
          tick={AXE}
          minTickGap={28}
        />
        <YAxis tickFormatter={formatEuroCompact} tickLine={false} axisLine={false} tick={AXE} width={56} />
        <Tooltip cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.5 }} content={(props) => <InfoBulle {...(props as BulleProps)} />} />
        <Area
          dataKey="valeur"
          type="stepAfter"
          stroke="var(--primary)"
          strokeWidth={2}
          fill="var(--primary)"
          fillOpacity={0.12}
          isAnimationActive={false}
          dot={donnees.length === 1}
        />
        <Line
          dataKey="achat"
          type="stepAfter"
          stroke="var(--muted-foreground)"
          strokeWidth={2}
          strokeDasharray="4 4"
          isAnimationActive={false}
          dot={false}
          activeDot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
