import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { PasswordForm } from "@/components/profil/password-form";
import { PseudoForm } from "@/components/profil/pseudo-form";
import { RankCard } from "@/components/ranks/rank-card";
import { WidgetContenu } from "@/components/widgets/widget-contenu";
import { lireProfil } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

export default function ProfilPage() {
  return (
    <>
      <PageHeader title="Profil" />
      <Suspense fallback={<Skeleton className="h-96 w-full max-w-2xl rounded-xl" />}>
        <ProfilContent />
      </Suspense>
    </>
  );
}

async function ProfilContent() {
  const user = await requireUser();
  const profil = await lireProfil(user.id);

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Card className="gap-4 p-5">
        <div>
          <p className="text-xl font-semibold">{profil.pseudo}</p>
          <p className="text-sm text-muted-foreground">{user.email}</p>
          {profil.is_admin && <p className="mt-2 text-xs font-medium text-primary">Administrateur</p>}
        </div>
        <div className="w-fit">
          <SignOutButton />
        </div>
      </Card>

      <Suspense fallback={<Skeleton className="h-32 w-full rounded-2xl" />}>
        <RankCard />
      </Suspense>

      <Card className="gap-4 p-5">
        <h2 className="font-medium">Modifier le pseudo</h2>
        {/* key : le formulaire repart du nouveau pseudo après modification. */}
        <PseudoForm key={profil.pseudo} pseudo={profil.pseudo} />
      </Card>

      <Card className="gap-4 p-5">
        <h2 className="font-medium">Changer le mot de passe</h2>
        <PasswordForm />
      </Card>

      <Card className="gap-4 p-5">
        <h2 className="font-medium">Widget iPhone</h2>
        <WidgetContenu />
      </Card>
    </div>
  );
}
