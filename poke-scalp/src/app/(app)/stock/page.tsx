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
  const [{ flux }, lots] = await Promise.all([searchParams.then((p) => listeFiltresSchema.parse(p)), operationService.stock()]);
  // key : arriver sur /stock avec un autre flux (lien du dashboard, menu) repart de ce flux.
  return <StockView key={flux} lots={lots} fluxInitial={flux} />;
}
