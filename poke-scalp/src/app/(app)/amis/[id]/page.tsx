import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { DuelVue } from "@/components/amis/duel-vue";
import { BackButton } from "@/components/back-button";
import { Skeleton } from "@/components/ui/skeleton";
import { idUtilisateurSchema } from "@/schemas/ami.schema";
import { lireDuel } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

type Props = Pick<PageProps<"/amis/[id]">, "params">;

export default function DuelPage({ params }: Props) {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <BackButton fallback="/amis" />
      <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Duel</h1>
      <Suspense fallback={<Skeleton className="h-125 w-full rounded-2xl" />}>
        <Contenu params={params} />
      </Suspense>
    </div>
  );
}

async function Contenu({ params }: Props) {
  await requireUser();
  const id = idUtilisateurSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const duel = await lireDuel(id.data);
  // On n'est plus amis : la liste à jour.
  if (!duel) redirect("/amis");
  return <DuelVue duel={duel} />;
}
