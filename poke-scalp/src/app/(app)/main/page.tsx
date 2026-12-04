import { Suspense } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SearchInput } from "@/components/search-input";
import { ListeSkeleton } from "@/components/operations/liste-skeleton";
import { OperationList } from "@/components/operations/operation-list";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import { hrefAvec } from "@/lib/url";
import { listeFiltresSchema } from "@/schemas/operation.schema";
import { operationService } from "@/server/services/operation.service";
import { requireUser } from "@/server/services/user.service";

export default function MainPage({ searchParams }: PageProps<"/main">) {
  return (
    <>
      <PageHeader title="Accueil" description="Tes dernières opérations, achats et ventes." />
      <Suspense fallback={<ListeSkeleton />}>
        <DernieresOperations searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function DernieresOperations({ searchParams }: Pick<PageProps<"/main">, "searchParams">) {
  await requireUser();
  const { q } = listeFiltresSchema.parse(await searchParams);
  const { items, total } = await operationService.liste({ q, flux: "tout", type: "tout", page: 1 });

  if (items.length === 0 && q === "") {
    return (
      <EmptyState
        title="Aucune opération pour l'instant"
        description="Enregistre ton premier achat pour commencer à suivre ton stock."
        action={
          <Link href={NEW_OPERATION_HREF} className={buttonVariants()}>
            Ajouter une opération
          </Link>
        }
      />
    );
  }

  return (
    <>
      <div className="mb-4">
        <SearchInput value={q} params={{}} />
      </div>
      {items.length === 0 ? (
        <EmptyState title="Aucune opération ne correspond" description="Essaie une autre recherche." />
      ) : (
        <>
          <OperationList operations={items} />
          {total > items.length && (
            <div className="mt-4 flex justify-center">
              <Link href={hrefAvec("/historique", { q }, {})} className={buttonVariants({ variant: "outline" })}>
                Voir tout l&apos;historique
                <ArrowRightIcon />
              </Link>
            </div>
          )}
        </>
      )}
    </>
  );
}
