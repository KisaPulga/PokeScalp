import { formatPart } from "@/lib/format";

// Aperçu du petit widget (même dessin que public/widget-iphone.js), avec des chiffres d'exemple.
const EXEMPLES = [
  { vue: "Total", benefice: 300, nonVendu: 2000 },
  { vue: "Scalp", benefice: 300, nonVendu: 500 },
  { vue: "Collection", benefice: 300, nonVendu: 1500 },
];

const euroRond = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function WidgetApercus() {
  // Mobile : deux exemples suffisent, le troisième passerait seul à la ligne.
  return (
    <ul aria-label="Exemples de widgets" className="grid grid-cols-2 gap-3 *:last:hidden sm:flex sm:*:last:flex">
      {EXEMPLES.map((e) => (
        <Apercu key={e.vue} {...e} />
      ))}
    </ul>
  );
}

function Apercu({ vue, benefice, nonVendu }: (typeof EXEMPLES)[number]) {
  const part = benefice / nonVendu;
  return (
    <li className="flex aspect-square w-full max-w-40 flex-col rounded-3xl border border-border bg-background p-4 sm:w-40">
      <span className="text-[13px] leading-tight font-semibold">PokeScalp</span>
      <span className="text-xs leading-tight font-medium text-muted-foreground">{vue}</span>
      <span className="my-auto text-4xl leading-none font-bold tabular-nums">{formatPart(part)}</span>
      <span aria-hidden className="flex h-3 gap-0.5">
        <span className="rounded-full bg-success" style={{ width: `${part * 100}%` }} />
        <span className="flex-1 rounded-full bg-foreground/20" />
      </span>
      <span className="mt-1.5 flex justify-between text-sm leading-tight tabular-nums">
        <span className="font-bold text-success">+{euroRond.format(benefice)}</span>
        <span className="text-muted-foreground">{euroRond.format(nonVendu)}</span>
      </span>
    </li>
  );
}
