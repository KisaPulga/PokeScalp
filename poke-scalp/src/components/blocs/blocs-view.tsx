"use client";

import { useMemo, useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { grouperSeries, periodeBloc } from "@/lib/blocs";
import { type Langue, seriesDeLangue } from "@/lib/langue";
import { LienPrepare } from "@/components/lien-prepare";
import { SegmentedControl } from "@/components/segmented";
import { formatMois, pluriel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database.types";
import { SerieLogo, SerieSymbole } from "./serie-logo";

type Bloc = Tables<"bloc">;
type Serie = Tables<"serie">;

const EXTENSIONS = [
  { value: "fr", label: "Français / Anglais" },
  { value: "ja", label: "Japonais" },
] as const satisfies readonly { value: Langue; label: string }[];

// Liste des blocs, du plus récent (en haut) au plus ancien ; chaque bloc se déplie sur ses extensions.
// stock : nombre d'articles en stock par série (id_serie -> quantité).
export function BlocsView({ blocs, series, stock }: { blocs: Bloc[]; series: Serie[]; stock: Record<string, number> }) {
  // Les extensions japonaises ont leur propre liste.
  const [langue, setLangue] = useState<(typeof EXTENSIONS)[number]["value"]>("fr");
  const groupes = useMemo(() => grouperSeries(blocs, seriesDeLangue(series, langue)), [blocs, series, langue]);
  const [ouverts, setOuverts] = useState<string[]>([]);
  const basculer = (cle: string) => setOuverts((o) => (o.includes(cle) ? o.filter((c) => c !== cle) : [...o, cle]));

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl label="Extensions" options={EXTENSIONS} value={langue} onChange={setLangue} />
      <ul className="flex flex-col gap-3">
      {groupes.map(({ bloc, series }) => {
        const cle = bloc?.id_bloc ?? "autres";
        const ouvert = ouverts.includes(cle);
        const enStock = series.reduce((n, s) => n + (stock[s.id_serie] ?? 0), 0);
        const panneau = `bloc-${cle}`;
        return (
          <li key={cle} className="overflow-hidden rounded-2xl border border-border bg-card">
            <button
              type="button"
              onClick={() => basculer(cle)}
              aria-expanded={ouvert}
              aria-controls={panneau}
              className="flex w-full items-center gap-4 p-3 text-left transition-colors outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-4"
            >
              <SerieLogo
                logo={bloc?.logo_url ?? null}
                nom={bloc?.nom ?? "Autres séries"}
                className="h-12 w-28 shrink-0 sm:w-36"
                sizes="144px"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold sm:text-lg">{bloc?.nom ?? "Autres séries"}</span>
                <span className="block text-sm text-muted-foreground">
                  {[pluriel(series.length, "extension"), bloc && periodeBloc(bloc, series)].filter(Boolean).join(" · ")}
                </span>
                {enStock > 0 && (
                  <span className="mt-1 inline-block rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                    {pluriel(enStock, "article")} en stock
                  </span>
                )}
              </span>
              <ChevronDownIcon
                className={cn("size-5 shrink-0 text-muted-foreground transition-transform", ouvert && "rotate-180")}
              />
            </button>

            {ouvert && (
              <ul id={panneau} className="grid grid-cols-2 gap-2 border-t border-border p-2 sm:grid-cols-3 sm:gap-3 sm:p-3">
                {series.map((serie) => (
                  <li key={serie.id_serie}>
                    <LienPrepare
                      href={`/blocs/${serie.id_serie}`}
                      className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-background/40 transition-colors outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <SerieLogo
                        logo={serie.logo_url}
                        logoSecours={bloc?.logo_url}
                        nom={serie.nom}
                        className="h-20 bg-muted/30 p-2 sm:h-24"
                        sizes="(min-width: 640px) 240px, 45vw"
                      />
                      <span className="flex flex-1 flex-col gap-1 p-2.5">
                        <span className="line-clamp-2 text-sm font-medium">{serie.nom}</span>
                        <span className="mt-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                          <SerieSymbole symbole={serie.symbole_url} code={serie.code} />
                          <span className="truncate">
                            {[serie.nb_cartes && pluriel(serie.nb_cartes, "carte"), serie.date_sortie && formatMois(serie.date_sortie)]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        {(stock[serie.id_serie] ?? 0) > 0 && (
                          <span className="text-xs font-medium text-primary">{stock[serie.id_serie]} en stock</span>
                        )}
                      </span>
                    </LienPrepare>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
      </ul>
    </div>
  );
}
