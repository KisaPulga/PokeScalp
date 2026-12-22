import { Suspense } from "react";
import { connection } from "next/server";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/server/services/user.service";
import { widgetService } from "@/server/services/widget.service";
import { WidgetApercus } from "./widget-apercu";
import { WidgetInstallation } from "./widget-installation";

// Bas de la page d'accueil : ce qu'est le widget iPhone, et comment l'installer.
export function WidgetSection() {
  return (
    <section aria-labelledby="widget-titre" className="flex flex-col gap-3">
      <h2 id="widget-titre" className="text-lg font-semibold">
        Le widget iPhone
      </h2>
      <Card className="gap-4 px-4">
        <p className="text-muted-foreground">
          Le bénéfice de l&apos;année face au non vendu, sur l&apos;écran d&apos;accueil : total, scalp ou collection.
        </p>
        <WidgetApercus />
        <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
          <Installation />
        </Suspense>
      </Card>
    </section>
  );
}

async function Installation() {
  await connection();
  await requireUser();
  return <WidgetInstallation actif={await widgetService.estActif()} />;
}
