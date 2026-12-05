import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { BlocsView } from "@/components/blocs/blocs-view";
import { PageHeader } from "@/components/layout/page-header";
import { stockParSerie } from "@/lib/blocs";
import { estBoosterOuvert } from "@/lib/stock";
import { catalogueService } from "@/server/services/catalogue.service";
import { operationService } from "@/server/services/operation.service";
import { requireUser } from "@/server/services/user.service";

export default function BlocsPage() {
  return (
    <>
      <PageHeader title="Blocs" description="Toutes les extensions Pokémon, de la plus récente à la plus ancienne." />
      <Suspense
        fallback={
          <div className="flex flex-col gap-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-[4.5rem] w-full rounded-2xl" />
            ))}
          </div>
        }
      >
        <Blocs />
      </Suspense>
    </>
  );
}

async function Blocs() {
  await requireUser();
  const [{ blocs, series }, lots] = await Promise.all([catalogueService.getBlocsEtSeries(), operationService.stock()]);
  const stock = Object.fromEntries(stockParSerie(lots, estBoosterOuvert));
  return <BlocsView blocs={blocs} series={series} stock={stock} />;
}
