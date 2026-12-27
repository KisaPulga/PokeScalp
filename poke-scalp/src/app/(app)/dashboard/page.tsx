import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { CarteCollection } from "@/components/carte-collection";
import { DashboardVue } from "@/components/dashboard/dashboard-vue";
import { PageHeader } from "@/components/layout/page-header";
import { fluxAutorise } from "@/lib/labels";
import { dashboardFiltresSchema } from "@/schemas/dashboard.schema";
import { lireDashboard, lireProfil } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <>
      <PageHeader title="Dashboard" description="Tes dépenses, ventes et bénéfices par flux et par période." />
      <Suspense fallback={<DashboardSkeleton />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Chargement">
      <Skeleton className="h-9 w-full rounded-lg sm:w-96" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  const user = await requireUser();
  const [params, { lignes, aujourdhui }, { random_actif: randomActif }] = await Promise.all([
    searchParams,
    lireDashboard(),
    lireProfil(user.id),
  ]);
  const demandes = dashboardFiltresSchema.parse(params);
  const filtres = { ...demandes, flux: fluxAutorise(demandes.flux, randomActif) };
  // key : arriver sur le dashboard avec d'autres filtres (lien, menu) repart de ces filtres.
  return (
    <DashboardVue
      key={JSON.stringify(filtres)}
      lignes={lignes}
      aujourdhui={aujourdhui}
      filtresInitiaux={filtres}
      randomActif={randomActif}
      collection={
        <Suspense fallback={<Skeleton className="h-72 w-full rounded-2xl" />}>
          <CarteCollection />
        </Suspense>
      }
    />
  );
}
