"use client";

import { useMemo } from "react";
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
} from "@/components/ui/combobox";
import { grouperSeries } from "@/lib/blocs";
import type { BlocOption, SerieOption as Serie } from "@/server/services/catalogue.service";

function serieLabel(serie: Serie): string {
  return serie.code ? `${serie.nom} (${serie.code})` : serie.nom;
}

// Choix d'une série (extension), groupées par bloc du plus récent au plus ancien.
// value / onChange : id de la série, "" = aucune.
export function SerieCombobox({
  id,
  series,
  blocs,
  value,
  onChange,
  disabled,
  placeholder = "Rechercher une série",
}: {
  id: string;
  series: Serie[];
  blocs: BlocOption[];
  value: string;
  onChange: (idSerie: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const groupes = useMemo(
    () => grouperSeries(blocs, series).map(({ bloc, series }) => ({ value: bloc?.nom ?? "Autres séries", items: series })),
    [blocs, series]
  );
  const choisie = series.find((s) => s.id_serie === value) ?? null;

  return (
    <Combobox
      items={groupes}
      value={choisie}
      onValueChange={(serie: Serie | null) => onChange(serie?.id_serie ?? "")}
      itemToStringLabel={serieLabel}
      itemToStringValue={(s: Serie) => s.id_serie}
      isItemEqualToValue={(a: Serie, b: Serie) => a.id_serie === b.id_serie}
      disabled={disabled}
    >
      <ComboboxInput id={id} placeholder={placeholder} disabled={disabled} showClear={choisie !== null} className="h-11 w-full md:h-10" />
      <ComboboxContent>
        <ComboboxEmpty>Aucune série trouvée</ComboboxEmpty>
        <ComboboxList>
          {(groupe: { value: string; items: Serie[] }) => (
            <ComboboxGroup key={groupe.value} items={groupe.items}>
              <ComboboxLabel>{groupe.value}</ComboboxLabel>
              <ComboboxCollection>
                {(serie: Serie) => (
                  <ComboboxItem key={serie.id_serie} value={serie}>
                    <span className="truncate">{serie.nom}</span>
                    {serie.code && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{serie.code}</span>}
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
