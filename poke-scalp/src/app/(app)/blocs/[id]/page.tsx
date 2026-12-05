import { Suspense } from "react";
import { notFound } from "next/navigation";
import { HistoryIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { BackButton } from "@/components/back-button";
import { SerieLogo, SerieSymbole } from "@/components/blocs/serie-logo";
import { EmptyState } from "@/components/empty-state";
import { Pagination } from "@/components/pagination";
import { ListeSkeleton } from "@/components/operations/liste-skeleton";
import { OperationList } from "@/components/operations/operation-list";
import { StockView } from "@/components/stock/stock-view";
import { formatMois, pluriel } from "@/lib/format";
import { hrefAvec } from "@/lib/url";
import { listeFiltresSchema } from "@/schemas/operation.schema";
import { idSchema } from "@/schemas/serie.schema";
import { catalogueService } from "@/server/services/catalogue.service";
import { operationService } from "@/server/services/operation.service";
import { photoService } from "@/server/services/photo.service";
import { requireUser } from "@/server/services/user.service";

type Props = PageProps<"/blocs/[id]">;

export default function SeriePage({ params, searchParams }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <BackButton fallback="/blocs" />
      <Suspense fallback={<Skeleton className="h-32 w-full rounded-2xl" />}>
        <EnTete params={params} />
      </Suspense>
      <section className="flex flex-col gap-3" aria-labelledby="stock-titre">
        <h2 id="stock-titre" className="text-lg font-semibold">
          En stock
        </h2>
        <Suspense fallback={<ListeSkeleton lignes={3} />}>
          <Stock params={params} searchParams={searchParams} />
        </Suspense>
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="historique-titre">
        <h2 id="historique-titre" className="text-lg font-semibold">
          Historique
        </h2>
        <Suspense fallback={<ListeSkeleton />}>
          <Historique params={params} searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}

async function idSerie(params: Props["params"]): Promise<string> {
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return id.data;
}

async function EnTete({ params }: Pick<Props, "params">) {
  await requireUser();
  const serie = await catalogueService.getSerie(await idSerie(params));
  if (!serie) notFound();
  const infos = [
    serie.bloc?.nom,
    serie.nb_cartes && pluriel(serie.nb_cartes, "carte"),
    serie.date_sortie && formatMois(serie.date_sortie),
  ].filter(Boolean);

  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-5 text-center sm:flex-row sm:text-left">
      <SerieLogo
        logo={serie.logo_url}
        logoSecours={serie.bloc?.logo_url}
        nom={serie.nom}
        className="h-24 w-full max-w-64 shrink-0"
        sizes="256px"
      />
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">{serie.nom}</h1>
        <p className="mt-1 flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-start">
          <SerieSymbole symbole={serie.symbole_url} code={serie.code} />
          {infos.join(" · ")}
        </p>
      </div>
    </div>
  );
}

async function Stock({ params, searchParams }: Props) {
  await requireUser();
  const id = await idSerie(params);
  const [p, lots, cartes] = await Promise.all([
    searchParams,
    operationService.stock(),
    // Catalogue indisponible : la page reste utilisable, sans onglet « Set ».
    photoService.catalogue(id, "carte").catch(() => []),
  ]);
  // ?flux=set : onglet « Set » (toutes les cartes de l'extension).
  const onglet = p.flux === "set" ? "set" : listeFiltresSchema.parse(p).flux;
  return (
    <StockView
      key={onglet}
      lots={lots.filter((l) => l.id_serie === id)}
      fluxInitial={onglet}
      chemin={`/blocs/${id}`}
      set={{ idSerie: id, cartes }}
    />
  );
}

async function Historique({ params, searchParams }: Props) {
  await requireUser();
  const [id, filtres] = await Promise.all([idSerie(params), searchParams.then((p) => listeFiltresSchema.parse(p))]);
  const { items, total, pages } = await operationService.liste({ ...filtres, flux: "tout", type: "tout", q: "" }, id);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={HistoryIcon}
        title="Aucune opération pour cette série"
        description="Choisis cette série dans le formulaire d'achat ou de vente pour la retrouver ici."
      />
    );
  }
  return (
    <>
      <p className="text-sm text-muted-foreground">{pluriel(total, "opération")}</p>
      <OperationList operations={items} retour={`/blocs/${id}`} />
      <Pagination
        page={filtres.page}
        pages={pages}
        href={(page) => hrefAvec(`/blocs/${id}`, {}, { page, flux: filtres.flux }, { page: 1, flux: "tout" })}
      />
    </>
  );
}
