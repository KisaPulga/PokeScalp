import { Suspense } from "react";
import { connection } from "next/server";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { WidgetApercus } from "@/components/widgets/widget-apercu";
import { WidgetInstallation } from "@/components/widgets/widget-installation";
import { requireUser } from "@/server/services/user.service";
import { widgetService } from "@/server/services/widget.service";

export default function WidgetsPage() {
  return (
    <>
      <PageHeader title="Widgets" description="Tes chiffres sur l'écran d'accueil de ton iPhone, sans ouvrir l'app." />
      <div className="flex max-w-2xl flex-col gap-4">
        <Card className="gap-4 p-5">
          <h2 className="font-medium">C&apos;est quoi ?</h2>
          <p className="text-sm text-muted-foreground">
            Un widget est un petit cadre posé sur l&apos;écran d&apos;accueil. Celui de PokeScalp montre si ton bénéfice de
            l&apos;année couvre l&apos;argent encore dans tes articles non vendus.
          </p>
          <WidgetApercus />
          <p className="text-xs text-muted-foreground">Chiffres d&apos;exemple.</p>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">Le pourcentage</strong> : la part du non vendu déjà couverte
              par ton bénéfice.
            </li>
            <li>
              <strong className="font-medium text-foreground">À gauche, en vert</strong> : ton bénéfice de l&apos;année,
              scalp et collection confondus.
            </li>
            <li>
              <strong className="font-medium text-foreground">À droite, en gris</strong> : le non vendu de la vue choisie
              (ouvert + restant), au prix d&apos;achat.
            </li>
          </ul>
        </Card>

        <Card className="gap-5 p-5">
          <h2 className="font-medium">L&apos;installer</h2>
          <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
            <Installation />
          </Suspense>
        </Card>

        <Card className="gap-4 p-5">
          <h2 className="font-medium">Bon à savoir</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground">
            <li>
              <strong className="font-medium text-foreground">Trois tailles</strong> : le petit et le moyen montrent une
              vue, le grand montre les trois.
            </li>
            <li>
              <strong className="font-medium text-foreground">Passer d&apos;une vue à l&apos;autre</strong> : règle un
              widget par vue, puis pose-les l&apos;un sur l&apos;autre. Ils forment une pile qui défile avec le doigt, de
              haut en bas.
            </li>
            <li>
              <strong className="font-medium text-foreground">Mise à jour</strong> : environ toutes les 30 minutes, au
              rythme choisi par l&apos;iPhone.
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}

async function Installation() {
  await connection();
  await requireUser();
  return <WidgetInstallation actif={await widgetService.estActif()} />;
}
