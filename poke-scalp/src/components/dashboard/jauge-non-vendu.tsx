import { formatEuro, formatEuroSigne, formatPart } from "@/lib/format";
import { cn } from "@/lib/utils";

// Jauge du non-vendu : gris sombre (plus que celui des articles ouverts), et la part déjà couverte par le bénéfice en vert (couleur du bénéfice).
const GRIS = "color-mix(in oklab, var(--ouvert) 50%, var(--card))";
const VERT = "var(--success)";

// Ce qui n'est pas vendu (ouvert + restant), et combien le bénéfice en couvre déjà. Dashboard et accueil.
export function JaugeNonVendu({
  nonVendu,
  benefice,
  labelBenefice,
  legende,
}: {
  nonVendu: number;
  benefice: number;
  labelBenefice: string;
  // Phrase sous la jauge tant que le bénéfice ne couvre pas tout.
  legende: string;
}) {
  // Part du non-vendu couverte par le bénéfice (rien s'il est négatif, tout s'il le dépasse).
  const couvert = nonVendu > 0 ? Math.min(1, Math.max(0, benefice) / nonVendu) : 0;
  // Une part réelle mais minuscule ne s'affiche pas « 0 % ».
  const partCouverte = couvert > 0 && couvert < 0.01 ? "< 1 %" : formatPart(couvert);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <span>
          Non vendu <span className="font-medium tabular-nums">{formatEuro(nonVendu)}</span>
          <span className="text-xs text-muted-foreground"> · ouvert + restant</span>
        </span>
        <span>
          {labelBenefice}{" "}
          <span className={cn("font-medium tabular-nums", benefice > 0 && "text-success", benefice < 0 && "text-loss")}>
            {formatEuroSigne(benefice)}
          </span>
          {couvert > 0 && <span className="text-muted-foreground tabular-nums"> · {partCouverte}</span>}
        </span>
      </div>
      {nonVendu > 0 && (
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
      )}
      <p className="text-xs text-muted-foreground">
        {nonVendu <= 0
          ? "Rien en attente de vente pour le moment."
          : benefice >= nonVendu
            ? "Le bénéfice couvre déjà tout ce qui n'est pas vendu."
            : legende}
      </p>
    </div>
  );
}
