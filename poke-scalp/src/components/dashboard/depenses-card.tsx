import { Card } from "@/components/ui/card";
import { formatEuro, formatEuroSigne, formatPart, pluriel } from "@/lib/format";
import type { Repartition } from "@/lib/stats";
import { cn } from "@/lib/utils";

// Couleurs des parts (vérifiées sur le fond sombre des cartes : écart de luminosité, daltonisme, contraste) :
// vendu en rose comme les ventes, ouvert en jaune, restant dans l'orange de l'app (logo, bouton +).
const PARTS = [
  { cle: "vendu", label: "Vendu", couleur: "#ff3db8", aide: "coût d'achat des articles vendus" },
  { cle: "ouvert", label: "Ouvert", couleur: "#f5f04a", aide: "scellés et boosters ouverts" },
  { cle: "restant", label: "Restant", couleur: "#ffaf40", aide: "encore en stock ou dans le classeur" },
] as const satisfies readonly { cle: keyof Repartition; label: string; couleur: string; aide: string }[];

// Jauge du non-vendu : gris clair, et la part déjà couverte par le bénéfice en vert (couleur du bénéfice).
const GRIS = "#9a9cab";
const VERT = "#2db673";

// Total dépensé sur la période, et ce qu'est devenu cet argent : vendu, ouvert ou encore là.
// En dessous : ce qui n'est pas vendu (ouvert + restant) du flux affiché, et combien le bénéfice en couvre déjà.
// Ce bénéfice est toujours celui de tous les flux (total, scalp et collection confondus).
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
  // Vrai sur scalp ou collection : le bénéfice affiché vient de tous les flux, on le précise.
  beneficeTousFlux?: boolean;
}) {
  const parts = PARTS.map((p) => ({ ...p, valeur: repartition[p.cle] }));
  const part = (valeur: number) => (depenses > 0 ? valeur / depenses : 0);
  const nonVendu = repartition.ouvert + repartition.restant;
  // Part du non-vendu couverte par le bénéfice (rien s'il est négatif, tout s'il le dépasse).
  const couvert = nonVendu > 0 ? Math.min(1, Math.max(0, benefice) / nonVendu) : 0;
  // Une part réelle mais minuscule ne s'affiche pas « 0 % ».
  const partCouverte = couvert > 0 && couvert < 0.01 ? "< 1 %" : formatPart(couvert);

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
            <div className="mt-1 flex flex-col gap-2 border-t border-border pt-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span>
                  Non vendu <span className="font-medium tabular-nums">{formatEuro(nonVendu)}</span>
                  <span className="text-xs text-muted-foreground"> · ouvert + restant</span>
                </span>
                <span>
                  {beneficeTousFlux ? "Bénéfice total" : "Bénéfice"}{" "}
                  <span
                    className={cn("font-medium tabular-nums", benefice > 0 && "text-success", benefice < 0 && "text-loss")}
                  >
                    {formatEuroSigne(benefice)}
                  </span>
                  {benefice > 0 && <span className="text-muted-foreground tabular-nums"> · {partCouverte}</span>}
                </span>
              </div>
              <div
                role="img"
                aria-label={`Non vendu ${formatEuro(nonVendu)}, dont ${partCouverte} déjà couvert par le bénéfice de ${formatEuroSigne(benefice)}`}
                className="flex h-3 gap-0.5 overflow-hidden rounded-full"
              >
                {couvert > 0 && (
                  <div
                    title={`Bénéfice : ${formatEuroSigne(benefice)} (${partCouverte} du non-vendu)`}
                    className="h-full min-w-1 rounded-l-full last:rounded-r-full"
                    style={{ width: `${couvert * 100}%`, background: VERT }}
                  />
                )}
                {couvert < 1 && (
                  <div
                    title={`Non vendu : ${formatEuro(nonVendu)}`}
                    className="h-full min-w-1 flex-1 rounded-r-full first:rounded-l-full"
                    style={{ background: GRIS }}
                  />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {benefice >= nonVendu
                  ? "Le bénéfice couvre déjà tout ce qui n'est pas vendu."
                  : `En vert : la part du non-vendu déjà couverte par le bénéfice de la période${beneficeTousFlux ? " (tous flux confondus)" : ""}.`}
              </p>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
