import { SearchInput } from "@/components/search-input";
import { PeriodeFiltre, valeurPeriode } from "@/components/periode-filtre";
import { SegmentedLinks } from "@/components/segmented";
import type { OptionPeriode, PeriodeChoisie } from "@/lib/periode";
import { FLUX_LABEL } from "@/lib/labels";
import { hrefAvec } from "@/lib/url";
import type { ListeFiltres } from "@/schemas/operation.schema";

const FLUX_OPTIONS = [
  { value: "tout", label: "Tout" },
  { value: "scalp", label: FLUX_LABEL.scalp },
  { value: "collection", label: FLUX_LABEL.collection },
] as const;

const TYPE_OPTIONS = [
  { value: "tout", label: "Tout" },
  { value: "achat", label: "Achats" },
  { value: "vente", label: "Ventes" },
] as const satisfies readonly { value: string; label: string }[];

export const FILTRES_DEFAUT = { flux: "tout", type: "tout", page: 1, q: "", periode: "tout" } as const;

// Onglets Tout / Scalp / Collection, filtre Achats / Ventes (optionnel), période (optionnelle) et recherche,
// tous gardés dans l'URL.
export function OperationFilters({
  pathname,
  filtres,
  avecType = false,
  periode,
}: {
  pathname: string;
  filtres: ListeFiltres;
  avecType?: boolean;
  periode?: { choisie: PeriodeChoisie; options: OptionPeriode[] };
}) {
  const courant = {
    q: filtres.q,
    flux: filtres.flux,
    type: avecType ? filtres.type : undefined,
    ...(periode && {
      periode: filtres.periode,
      [filtres.periode]: valeurPeriode(filtres.periode, periode.choisie),
    }),
  };
  const href = (changes: Record<string, string | null>) => hrefAvec(pathname, courant, { ...changes, page: null }, FILTRES_DEFAUT);

  return (
    <div className="mb-4 flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <SegmentedLinks label="Flux" options={FLUX_OPTIONS} value={filtres.flux} href={(flux) => href({ flux })} />
        {avecType && (
          <SegmentedLinks
            label="Type d'opération"
            options={TYPE_OPTIONS}
            value={filtres.type}
            href={(type) => href({ type })}
          />
        )}
      </div>
      {periode && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <PeriodeFiltre periode={filtres.periode} choisie={periode.choisie} options={periode.options} href={href} />
        </div>
      )}
      <SearchInput value={filtres.q} params={courant} />
    </div>
  );
}
