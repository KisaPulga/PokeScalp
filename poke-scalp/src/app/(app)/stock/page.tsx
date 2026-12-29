import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ListeSkeleton } from "@/components/operations/liste-skeleton";
import { StockView } from "@/components/stock/stock-view";
import { fluxAutorise } from "@/lib/labels";
import { listeFiltresSchema } from "@/schemas/operation.schema";
import { lireInfosManquantes, lireProfil, lireSourcesVente, lireStock } from "@/server/lectures";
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
  const user = await requireUser();
  const [params, lots, { random_actif: randomActif }] = await Promise.all([searchParams, lireStock(), lireProfil(user.id)]);
  const flux = fluxAutorise(listeFiltresSchema.parse(params).flux, randomActif);
  // ?ouverts=1 (carte « Ouvert » du dashboard) : la liste des articles ouverts s'affiche directement.
  const ouverts = params.ouverts === "1";
  // ?vise=1 (encadré de l'accueil) : seulement les prix visés atteints.
  const vise = params.vise === "1";
  // key : arriver sur /stock avec un autre flux (lien du dashboard, menu) repart de ce flux.
  return <StockView key={`${flux}|${ouverts}|${vise}`} lots={lots} infos={lireInfosManquantes()} sources={lireSourcesVente()} fluxInitial={flux} randomActif={randomActif} ouvertsInitial={ouverts} viseInitial={vise} />;
}
