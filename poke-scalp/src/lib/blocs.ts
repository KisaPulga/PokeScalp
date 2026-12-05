// Blocs (générations du JCC) et leurs extensions : tri et libellés (fonctions pures).
import type { Tables } from "@/types/database.types";

type Bloc = Pick<Tables<"bloc">, "id_bloc" | "nom" | "ordre" | "en_cours">;
type Serie = Pick<Tables<"serie">, "id_serie" | "nom" | "id_bloc" | "date_sortie">;

// Extensions de la plus récente à la plus ancienne (sans date : à la fin).
export function trierSeries<S extends Serie>(series: S[]): S[] {
  return [...series].sort(
    (a, b) => (b.date_sortie ?? "").localeCompare(a.date_sortie ?? "") || a.nom.localeCompare(b.nom, "fr")
  );
}

// Blocs dans leur ordre d'affichage, chacun avec ses extensions triées.
// Les séries sans bloc sont regroupées à la fin (bloc = null).
export function grouperSeries<B extends Bloc, S extends Serie>(blocs: B[], series: S[]): { bloc: B | null; series: S[] }[] {
  const groupes = [...blocs]
    .sort((a, b) => a.ordre - b.ordre)
    .map((bloc) => ({ bloc: bloc as B | null, series: trierSeries(series.filter((s) => s.id_bloc === bloc.id_bloc)) }));
  const connus = new Set(blocs.map((b) => b.id_bloc));
  const orphelines = trierSeries(series.filter((s) => !s.id_bloc || !connus.has(s.id_bloc)));
  if (orphelines.length > 0) groupes.push({ bloc: null, series: orphelines });
  return groupes.filter((g) => g.series.length > 0);
}

// Période couverte par un bloc : "2023 – 2025", "2011", ou "2025 →" s'il est encore en cours.
export function periodeBloc(bloc: Pick<Bloc, "en_cours">, series: Pick<Serie, "date_sortie">[]): string {
  const annees = series.flatMap((s) => (s.date_sortie ? [Number(s.date_sortie.slice(0, 4))] : []));
  if (annees.length === 0) return "";
  const debut = Math.min(...annees);
  const fin = Math.max(...annees);
  if (bloc.en_cours) return `${debut} →`;
  return debut === fin ? String(debut) : `${debut} – ${fin}`;
}

// Articles en stock par série (les boosters ouverts de la Collection ne sont plus en stock).
export function stockParSerie(
  lots: { id_serie: string | null; quantite_restante: number; flux: "scalp" | "collection"; type_libelle: string }[],
  estHorsStock: (lot: { flux: "scalp" | "collection"; type_libelle: string }) => boolean
): Map<string, number> {
  const parSerie = new Map<string, number>();
  for (const lot of lots) {
    if (!lot.id_serie || lot.quantite_restante <= 0 || estHorsStock(lot)) continue;
    parSerie.set(lot.id_serie, (parSerie.get(lot.id_serie) ?? 0) + lot.quantite_restante);
  }
  return parSerie;
}
