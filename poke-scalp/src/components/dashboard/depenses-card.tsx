import { Card } from "@/components/ui/card";
import { formatEuro, formatPart, pluriel } from "@/lib/format";
import type { Repartition } from "@/lib/stats";

// Couleurs des parts (vérifiées sur le fond sombre des cartes : écart de luminosité, daltonisme, contraste) :
// vendu en rose comme les ventes, ouvert en jaune, restant dans l'orange de l'app (logo, bouton +).
// Chaque part est aussi nommée avec son montant dans la légende : la couleur n'est jamais seule.
const PARTS = [
  { cle: "vendu", label: "Vendu", couleur: "#ff3db8", aide: "coût d'achat des articles vendus" },
  { cle: "ouvert", label: "Ouvert", couleur: "#f5f04a", aide: "scellés et boosters ouverts" },
  { cle: "restant", label: "Restant", couleur: "#ffaf40", aide: "encore en stock ou dans le classeur" },
] as const satisfies readonly { cle: keyof Repartition; label: string; couleur: string; aide: string }[];

// Total dépensé sur la période, et ce qu'est devenu cet argent : vendu, ouvert ou encore là.
export function DepensesCard({
  depenses,
  nbAchats,
  repartition,
  recupere,
}: {
  depenses: number;
  nbAchats: number;
  repartition: Repartition;
  // Ventes sans achat lié (cartes tirées des ouvertures, revendues) : l'argent récupéré sur l'ouvert.
  recupere: number;
}) {
  const parts = PARTS.map((p) => ({ ...p, valeur: repartition[p.cle] }));
  const part = (valeur: number) => (depenses > 0 ? valeur / depenses : 0);
  // Dans la barre, la part récupérée ne peut pas dépasser l'ouvert.
  const recupereBarre = Math.min(recupere, repartition.ouvert);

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
                  title={`${p.label} : ${formatEuro(p.valeur)} (${formatPart(part(p.valeur))})${
                    p.cle === "ouvert" && recupere > 0 ? ` · ${formatEuro(recupere)} récupérés en revente` : ""
                  }`}
                  className="flex h-full min-w-1 first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${part(p.valeur) * 100}%`, background: p.couleur }}
                >
                  {p.cle === "ouvert" && recupereBarre > 0 && (
                    // Hachures : la part de l'ouvert déjà revendue (cartes tirées).
                    <div
                      className="h-full"
                      style={{
                        width: `${(recupereBarre / p.valeur) * 100}%`,
                        background: `repeating-linear-gradient(135deg, ${p.couleur} 0 3px, #a39d14 3px 5px)`,
                      }}
                    />
                  )}
                </div>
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
                  {p.cle === "ouvert" && recupere > 0 && (
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs">
                      <span
                        aria-hidden
                        className="size-2.5 shrink-0 rounded-sm"
                        style={{ background: `repeating-linear-gradient(135deg, ${p.couleur} 0 2px, #a39d14 2px 4px)` }}
                      />
                      <span>
                        dont <span className="font-medium tabular-nums">{formatEuro(recupere)}</span> récupérés en
                        revente
                        {p.valeur > 0 && (
                          <span className="text-muted-foreground tabular-nums"> · {formatPart(recupere / p.valeur)}</span>
                        )}
                      </span>
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
