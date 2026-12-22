import { Suspense } from "react";
import { connection } from "next/server";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/server/services/user.service";
import { widgetService } from "@/server/services/widget.service";
import { WidgetApercus } from "./widget-apercu";
import { WidgetInstallation } from "./widget-installation";

// Bas de la page d'accueil : ce qu'est le widget iPhone, et comment l'installer (replié).
export function WidgetSection() {
  return (
    <section aria-labelledby="widget-titre" className="flex flex-col gap-3">
      <h2 id="widget-titre" className="text-lg font-semibold">
        Le widget iPhone
      </h2>
      <Card className="gap-4 px-4">
        <p className="max-w-2xl text-muted-foreground">
          Un petit cadre sur l&apos;écran d&apos;accueil de ton iPhone, pour suivre tes chiffres sans ouvrir l&apos;app :
          total, scalp ou collection.
        </p>
        <WidgetApercus />
        <p className="-mt-2 text-xs text-muted-foreground">Chiffres d&apos;exemple.</p>
        <p className="max-w-2xl text-muted-foreground">
          Le <strong className="font-medium text-foreground">pourcentage</strong> est la part de ton non vendu déjà
          couverte par ton bénéfice de l&apos;année. En bas, ton{" "}
          <strong className="font-medium text-success">bénéfice total</strong> à gauche et le{" "}
          <strong className="font-medium text-foreground">non vendu</strong> à droite, au prix d&apos;achat.
        </p>
        <details className="rounded-xl border border-border px-4 py-3">
          <summary className="cursor-pointer font-medium">Installer le widget</summary>
          <div className="mt-5 max-w-2xl">
            <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
              <Installation />
            </Suspense>
          </div>
        </details>
      </Card>
    </section>
  );
}

async function Installation() {
  await connection();
  await requireUser();
  return <WidgetInstallation actif={await widgetService.estActif()} />;
}
