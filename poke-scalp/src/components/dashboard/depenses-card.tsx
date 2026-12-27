import { Card } from "@/components/ui/card";
import { formatEuro, formatPart, pluriel } from "@/lib/format";
import type { Repartition } from "@/lib/stats";
import { JaugeNonVendu } from "./jauge-non-vendu";

// Couleurs des parts (vérifiées sur le fond sombre des cartes : écart de luminosité, daltonisme, contraste) :
// vendu en jaune pâle comme les ventes, ouvert en gris ardoise, restant dans l'or de l'app (logo, bouton +).
const PARTS = [
  { cle: "vendu", label: "Vendu", couleur: "var(--vente)", aide: "coût d'achat des articles vendus" },
  { cle: "ouvert", label: "Ouvert", couleur: "var(--ouvert)", aide: "scellés et boosters ouverts" },
  { cle: "restant", label: "Restant", couleur: "var(--primary)", aide: "encore en stock ou dans le classeur" },
] as const satisfies readonly { cle: keyof Repartition; label: string; couleur: string; aide: string }[];

// Total dépensé sur la période, et ce qu'est devenu cet argent : vendu, ouvert ou encore là.
// En dessous : ce qui n'est pas vendu (ouvert + restant) du flux affiché, et combien le bénéfice en couvre déjà.
// Ce bénéfice est toujours celui de tous les flux (scalp, collection et random confondus).
export function DepensesCard({
  depenses,
  nbAchats,
  repartition,
  benefice,
  beneficeTousFlux = false,
}: {
  depenses: number;
  nbAchats: number;
  repartition: Repartition;
  benefice: number;
  // Vrai sur scalp, collection ou random : le bénéfice affiché vient de tous les flux, on le précise.
  beneficeTousFlux?: boolean;
}) {
  const parts = PARTS.map((p) => ({ ...p, valeur: repartition[p.cle] }));
  const part = (valeur: number) => (depenses > 0 ? valeur / depenses : 0);
  const nonVendu = repartition.ouvert + repartition.restant;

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
                    {p.label} <span className="font-medium tabular-nums">{formatEuro(p.valeur)}</span>
                    <span className="text-muted-foreground tabular-nums"> · {formatPart(part(p.valeur))}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{p.aide}</span>
                </span>
              </li>
            ))}
          </ul>

          {nonVendu > 0 && (
            <div className="mt-1 border-t border-border pt-3">
              <JaugeNonVendu
                nonVendu={nonVendu}
                benefice={benefice}
                labelBenefice={beneficeTousFlux ? "Bénéfice total" : "Bénéfice"}
                legende={`En vert : la part du non-vendu déjà couverte par le bénéfice de la période${beneficeTousFlux ? " (tous flux confondus)" : ""}.`}
              />
            </div>
          )}
        </>
      )}
    </Card>
  );
}
