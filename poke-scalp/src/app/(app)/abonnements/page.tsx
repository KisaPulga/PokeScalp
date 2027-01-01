import { Suspense } from "react";
import { AbonnementsVue } from "@/components/abonnements/abonnements-vue";
import { Skeleton } from "@/components/ui/skeleton";
import { lireAbonnements } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

export default function AbonnementsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full max-w-2xl rounded-xl" />}>
      <Abonnements />
    </Suspense>
  );
}

async function Abonnements() {
  await requireUser();
  return <AbonnementsVue {...await lireAbonnements()} />;
}
