import { SearchInput } from "@/components/search-input";
import { PeriodeFiltre, paramsCourants } from "@/components/periode-filtre";
import { SegmentedLinks } from "@/components/segmented";
import type { PeriodeChoisie, SelectPeriode } from "@/lib/periode";
import { optionsFlux } from "@/lib/labels";
import { hrefAvec } from "@/lib/url";
import type { ListeFiltres } from "@/schemas/operation.schema";

const TYPE_OPTIONS = [
  { value: "tout", label: "Tout" },
  { value: "achat", label: "Achats" },
  { value: "vente", label: "Ventes" },
] as const satisfies readonly { value: string; label: string }[];

export const FILTRES_DEFAUT = { flux: "tout", type: "tout", page: 1, q: "", periode: "tout" } as const;

// Onglets Tout / Scalp / Collection (/ Random), filtre Achats / Ventes (optionnel), période (optionnelle) et recherche,
// tous gardés dans l'URL.
export function OperationFilters({
  pathname,
  filtres,
  randomActif,
  avecType = false,
  periode,
}: {
  pathname: string;
  filtres: ListeFiltres;
  randomActif: boolean;
  avecType?: boolean;
  periode?: { choisie: PeriodeChoisie; selects: SelectPeriode[] };
}) {
  const courant = {
    q: filtres.q,
    flux: filtres.flux,
    type: avecType ? filtres.type : undefined,
    ...(periode && {
      periode: filtres.periode,
      ...paramsCourants(filtres.periode, periode.choisie),
    }),
  };
  const href = (changes: Record<string, string | null>) => hrefAvec(pathname, courant, { ...changes, page: null }, FILTRES_DEFAUT);

  return (
    <div className="mb-4 flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <SegmentedLinks label="Flux" options={optionsFlux(randomActif, "Tout")} value={filtres.flux} href={(flux) => href({ flux })} />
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
        <PeriodeFiltre periode={filtres.periode} selects={periode.selects} href={href} />
      )}
      <SearchInput value={filtres.q} params={courant} />
    </div>
  );
}
