import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { lireWidgetActif } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";
import { WidgetApercus } from "./widget-apercu";
import { WidgetInstallation } from "./widget-installation";

// Widget iPhone, affiché en bas du profil et dans le guide : ce qu'il montre, et comment l'installer.
export function WidgetContenu() {
  return (
    <>
      <p className="text-muted-foreground">Ton bénéfice des 12 derniers mois et ton non vendu, sans ouvrir l&apos;app.</p>
      <WidgetApercus />
      <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
        <Installation />
      </Suspense>
    </>
  );
}

async function Installation() {
  await requireUser();
  return <WidgetInstallation actif={await lireWidgetActif()} />;
}
