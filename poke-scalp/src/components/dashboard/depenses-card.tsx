import { Card } from "@/components/ui/card";
import { formatEuro, formatPart, pluriel } from "@/lib/format";
import type { Repartition } from "@/lib/stats";

// Couleurs des parts (vérifiées sur le fond sombre des cartes : écart de luminosité, daltonisme, contraste).
// Chaque part est aussi nommée avec son montant dans la légende : la couleur n'est jamais seule.
const PARTS = [
  { cle: "vendu", label: "Vendu", couleur: "#00a0d7", aide: "coût d'achat des articles vendus" },
  { cle: "ouvert", label: "Ouvert", couleur: "#7e6cf7", aide: "scellés et boosters ouverts" },
  { cle: "restant", label: "Restant", couleur: "#d98514", aide: "encore en stock ou dans le classeur" },
] as const satisfies readonly { cle: keyof Repartition; label: string; couleur: string; aide: string }[];

// Total dépensé sur la période, et ce qu'est devenu cet argent : vendu, ouvert ou encore là.
export function DepensesCard({
  depenses,
  nbAchats,
  repartition,
}: {
  depenses: number;
  nbAchats: number;
  repartition: Repartition;
}) {
  const parts = PARTS.map((p) => ({ ...p, valeur: repartition[p.cle] }));
  const part = (valeur: number) => (depenses > 0 ? valeur / depenses : 0);

  return (
    <Card className="col-span-2 gap-3 p-4 lg:col-span-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Dépenses</p>
          <p className="text-2xl font-semibold tabular-nums">{formatEuro(depenses)}</p>
        </div>
        <p className="text-xs text-muted-foreground">{pluriel(nbAchats, "achat")}</p>
      </div>

      {depenses > 0 && (
        <>
          <div
            role="img"
            aria-label={parts.map((p) => `${p.label} ${formatEuro(p.valeur)}`).join(", ")}
            className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted"
          >
            {parts
              .filter((p) => p.valeur > 0)
              .map((p) => (
                <div
                  key={p.cle}
                  title={`${p.label} : ${formatEuro(p.valeur)} (${formatPart(part(p.valeur))})`}
                  className="h-full min-w-1 first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${part(p.valeur) * 100}%`, background: p.couleur }}
                />
              ))}
          </div>
          <ul className="grid gap-2 sm:grid-cols-3">
            {parts.map((p) => (
              <li key={p.cle} className="flex items-start gap-2 text-sm">
                <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: p.couleur }} />
                <span className="flex min-w-0 flex-col">
                  <span>
                    {p.label}{" "}
                    <span className="font-medium tabular-nums">{formatEuro(p.valeur)}</span>
                    <span className="text-muted-foreground tabular-nums"> · {formatPart(part(p.valeur))}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{p.aide}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
