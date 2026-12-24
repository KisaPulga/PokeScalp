import { NomApp } from "@/components/layout/logo";
import { RankLogo } from "@/components/ranks/rank-visuel";
import { formatPart } from "@/lib/format";
import { rankDe } from "@/lib/ranks";

// Aperçu du petit widget (même dessin que public/widget-iphone.js), avec des chiffres d'exemple.
const EXEMPLES = [
  { vue: "Total", benefice: 300, nonVendu: 2000 },
  { vue: "Scalp", benefice: 300, nonVendu: 500 },
  { vue: "Collection", benefice: 300, nonVendu: 1500 },
];

const euroRond = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function WidgetApercus() {
  return (
    <ul aria-label="Exemples de widgets" className="flex gap-2">
      {EXEMPLES.map((e) => (
        <Apercu key={e.vue} {...e} />
      ))}
    </ul>
  );
}

function Apercu({ vue, benefice, nonVendu }: (typeof EXEMPLES)[number]) {
  const part = benefice / nonVendu;
  const { actuel } = rankDe(benefice);
  return (
    <li className="relative flex aspect-square w-full max-w-28 flex-col rounded-2xl border border-border bg-linear-to-b from-[#1a2442] to-background p-2.5 leading-tight text-foreground">
      <NomApp className="text-[10px] font-semibold" />
      <span className="text-[9px] text-muted-foreground">{vue}</span>
      <span className="my-auto text-2xl leading-none font-bold tabular-nums">{formatPart(part)}</span>
      {actuel && <RankLogo rank={actuel} className="absolute top-2 right-1.5 size-8 max-[380px]:hidden" />}
      <span aria-hidden className="flex h-1.5 gap-px">
        <span className="rounded-full bg-success" style={{ width: `${part * 100}%` }} />
        <span className="flex-1 rounded-full bg-foreground/20" />
      </span>
      <span className="mt-1 flex justify-between text-[9px] whitespace-nowrap tabular-nums">
        <span className="font-bold text-success">+{euroRond.format(benefice)}</span>
        <span className="text-muted-foreground">{euroRond.format(nonVendu)}</span>
      </span>
    </li>
  );
}
