import { Suspense } from "react";
import { PackageIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/stat-card";
import { ListeSkeleton } from "@/components/operations/liste-skeleton";
import { OperationFilters } from "@/components/operations/operation-filters";
import { StockList } from "@/components/operations/stock-list";
import { formatEuro } from "@/lib/format";
import { grouperStock } from "@/lib/operation";
import { listeFiltresSchema } from "@/schemas/operation.schema";
import { operationService } from "@/server/services/operation.service";
import { requireUser } from "@/server/services/user.service";

export default function StockPage({ searchParams }: PageProps<"/stock">) {
  return (
    <>
      <PageHeader title="Stock" description="Articles encore en ta possession, au prix d'achat réel de chaque lot." />
      <Suspense fallback={<ListeSkeleton lignes={3} />}>
        <Stock searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Stock({ searchParams }: Pick<PageProps<"/stock">, "searchParams">) {
  await requireUser();
  const filtres = listeFiltresSchema.parse(await searchParams);
  const { lignes, quantite, valeur } = grouperStock(await operationService.stock(filtres));
  const filtre = filtres.q !== "" || filtres.flux !== "tout";

  return (
    <>
      <OperationFilters pathname="/stock" filtres={filtres} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Articles en stock" value={String(quantite)} />
        <StatCard label="Valeur du stock" value={formatEuro(valeur)} hint="Au prix d'achat" />
      </div>
      {lignes.length === 0 ? (
        <EmptyState
          icon={PackageIcon}
          title={filtre ? "Aucun article ne correspond" : "Aucun article en stock"}
          description={filtre ? "Essaie un autre filtre ou une autre recherche." : "Tes achats non vendus apparaîtront ici."}
        />
      ) : (
        <StockList lignes={lignes} />
      )}
    </>
  );
}
