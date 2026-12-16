import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ListeSkeleton } from "@/components/operations/liste-skeleton";
import { StockView } from "@/components/stock/stock-view";
import { listeFiltresSchema } from "@/schemas/operation.schema";
import { operationService } from "@/server/services/operation.service";
import { requireUser } from "@/server/services/user.service";

export default function StockPage({ searchParams }: PageProps<"/stock">) {
  return (
    <>
      <PageHeader title="Stock" description="Articles encore en ta possession, au prix d'achat réel." />
      <Suspense fallback={<ListeSkeleton lignes={3} />}>
        <Stock searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Stock({ searchParams }: Pick<PageProps<"/stock">, "searchParams">) {
  await requireUser();
  const [params, lots] = await Promise.all([searchParams, operationService.stock()]);
  const { flux } = listeFiltresSchema.parse(params);
  // ?ouverts=1 (carte « Ouvert » du dashboard) : la liste des articles ouverts s'affiche directement.
  const ouverts = params.ouverts === "1";
  // key : arriver sur /stock avec un autre flux (lien du dashboard, menu) repart de ce flux.
  return <StockView key={`${flux}|${ouverts}`} lots={lots} fluxInitial={flux} ouvertsInitial={ouverts} />;
}
