import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { NEW_OPERATION_HREF } from "@/lib/navigation";

export default function MainPage() {
  return (
    <>
      <PageHeader title="Accueil" description="Tes dernières opérations, achats et ventes." />
      <EmptyState
        title="Aucune opération pour l'instant"
        description="Enregistre ton premier achat pour commencer à suivre ton stock."
        action={
          <Link href={NEW_OPERATION_HREF} className={buttonVariants()}>
            Ajouter une opération
          </Link>
        }
      />
    </>
  );
}
