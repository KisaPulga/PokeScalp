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
      <p className="text-muted-foreground">Le bénéfice de l&apos;année face au non vendu, sur l&apos;écran d&apos;accueil : total, scalp, collection ou random. Le petit widget montre aussi le logo de ton niveau, comme celui de l&apos;écran verrouillé.</p>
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
