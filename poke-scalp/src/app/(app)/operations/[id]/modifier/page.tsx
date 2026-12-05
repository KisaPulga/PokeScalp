import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { NouvelleVisite } from "@/components/forms/nouvelle-visite";
import { OperationForm } from "@/components/operations/operation-form";
import { valeursDepuisOperation } from "@/lib/operation";
import { cheminRetour } from "@/lib/url";
import { idSchema } from "@/schemas/serie.schema";
import { catalogueService } from "@/server/services/catalogue.service";
import { operationService } from "@/server/services/operation.service";
import { requireUser } from "@/server/services/user.service";

type Props = PageProps<"/operations/[id]/modifier">;

export default function ModifierOperationPage({ params, searchParams }: Props) {
  return (
    <>
      <PageHeader title="Modifier l'opération" />
      <Suspense fallback={<Skeleton className="h-[32rem] w-full max-w-2xl rounded-xl" />}>
        <Formulaire params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Formulaire({ params, searchParams }: Props) {
  await requireUser();
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const retour = cheminRetour((await searchParams).retour);

  const [detail, catalogue] = await Promise.all([operationService.detail(id.data), catalogueService.getCatalogue()]);
  if (!detail) notFound();
  const { operation, liens, photoPerso, photoPersoDos } = detail;

  const liensVente =
    operation.type_operation === "vente"
      ? liens.map((l) => ({ id_operation_achat: l.operation.id_operation, quantite: l.quantite }))
      : [];

  return (
    <NouvelleVisite>
      <OperationForm
        catalogue={catalogue}
        mode={{ kind: "modification", id: operation.id_operation, achatVendu: (operation.quantite_vendue ?? 0) > 0 }}
        defaultValues={valeursDepuisOperation(operation, liensVente)}
        photoPersoUrl={photoPerso}
        photoPersoDosUrl={photoPersoDos}
        retour={retour}
      />
    </NouvelleVisite>
  );
}
