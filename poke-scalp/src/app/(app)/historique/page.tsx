import { Suspense } from "react";
import Link from "next/link";
import { HistoryIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/pagination";
import { ListeSkeleton } from "@/components/operations/liste-skeleton";
import { FILTRES_DEFAUT, OperationFilters } from "@/components/operations/operation-filters";
import { OperationList } from "@/components/operations/operation-list";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import { pluriel } from "@/lib/format";
import { fluxAutorise } from "@/lib/labels";
import { hrefAvec } from "@/lib/url";
import { listeFiltresSchema } from "@/schemas/operation.schema";
import { lireHistorique, lireProfil } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

export default function HistoriquePage({ searchParams }: PageProps<"/historique">) {
  return (
    <>
      <PageHeader title="Historique" description="Tous tes achats et ventes." />
      <Suspense fallback={<ListeSkeleton />}>
        <Historique searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Historique({ searchParams }: Pick<PageProps<"/historique">, "searchParams">) {
  const user = await requireUser();
  const [params, { random_actif: randomActif }] = await Promise.all([searchParams, lireProfil(user.id)]);
  const demandes = listeFiltresSchema.parse(params);
  const filtres = { ...demandes, flux: fluxAutorise(demandes.flux, randomActif) };
  const { periode, items, total, pages } = await lireHistorique(filtres);
  const filtre = filtres.q !== "" || filtres.flux !== "tout" || filtres.type !== "tout" || filtres.periode !== "tout";

  return (
    <>
      <OperationFilters pathname="/historique" filtres={filtres} randomActif={randomActif} avecType periode={periode} />
      {items.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title={filtre ? "Aucune opération ne correspond" : "Aucune opération enregistrée"}
          description={filtre ? "Essaie un autre filtre ou une autre recherche." : undefined}
          action={
            !filtre && (
              <Link href={NEW_OPERATION_HREF} className={buttonVariants()}>
                Ajouter une opération
              </Link>
            )
          }
        />
      ) : (
        <>
          <p className="mb-2 text-sm text-muted-foreground">{pluriel(total, "opération")}</p>
          <OperationList operations={items} />
          <Pagination
            page={filtres.page}
            pages={pages}
            href={(page) => hrefAvec("/historique", filtres, { page }, FILTRES_DEFAUT)}
          />
        </>
      )}
    </>
  );
}
