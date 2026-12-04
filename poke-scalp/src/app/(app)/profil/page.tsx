import { Suspense } from "react";
import { connection } from "next/server";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { requireUser, userService } from "@/server/services/user.service";

export default function ProfilPage() {
  return (
    <>
      <PageHeader title="Profil" />
      <Suspense fallback={<Skeleton className="h-32 w-full rounded-xl" />}>
        <ProfilContent />
      </Suspense>
    </>
  );
}

async function ProfilContent() {
  await connection();
  const user = await requireUser();
  const profil = await userService.getProfil(user.id);

  return (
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
  );
}
