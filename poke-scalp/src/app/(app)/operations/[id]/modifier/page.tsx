import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { NouvelleVisite } from "@/components/forms/nouvelle-visite";
import { OperationForm } from "@/components/operations/operation-form";
import { valeursDepuisOperation } from "@/lib/operation";
import { calculBooster, prixReel } from "@/lib/prix-booster";
import { cheminRetour } from "@/lib/url";
import { idSchema } from "@/schemas/serie.schema";
import { lireCatalogue, lireOperation, lireProfil } from "@/server/lectures";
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
  const user = await requireUser();
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const retour = cheminRetour((await searchParams).retour);

  const [detail, catalogue, { random_actif: randomActif }] = await Promise.all([
    lireOperation(id.data),
    lireCatalogue(),
    lireProfil(user.id),
  ]);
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
        randomActif={randomActif}
        mode={{ kind: "modification", id: operation.id_operation, achatVendu: (operation.quantite_vendue ?? 0) > 0 }}
        defaultValues={valeursDepuisOperation(operation, liensVente)}
        booster={calculBooster(operation)}
        prixBooster={prixReel(operation)}
        photoPersoUrl={photoPerso}
        photoPersoDosUrl={photoPersoDos}
        retour={retour}
      />
    </NouvelleVisite>
  );
}
