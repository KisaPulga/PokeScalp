import { Suspense } from "react";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/server/services/user.service";
import { widgetService } from "@/server/services/widget.service";
import { WidgetApercus } from "./widget-apercu";
import { WidgetInstallation } from "./widget-installation";

// Widget iPhone, affiché en bas du profil et dans le guide : ce qu'il montre, et comment l'installer.
export function WidgetContenu() {
  return (
    <>
      <p className="text-muted-foreground">Le bénéfice de l&apos;année face au non vendu, sur l&apos;écran d&apos;accueil : total, scalp ou collection. Le petit widget montre aussi le logo de ton niveau.</p>
      <WidgetApercus />
      <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
        <Installation />
      </Suspense>
    </>
  );
}

async function Installation() {
  await connection();
  await requireUser();
  return <WidgetInstallation actif={await widgetService.estActif()} />;
}
