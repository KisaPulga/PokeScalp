import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";

export default function NouvelleOperationPage() {
  return (
    <>
      <PageHeader title="Nouvelle opération" description="Enregistre un achat ou une vente." />
      <EmptyState
        title="Formulaire en cours de construction"
        description="Il sera disponible une fois la base de données en place (phase 4)."
      />
    </>
  );
}
