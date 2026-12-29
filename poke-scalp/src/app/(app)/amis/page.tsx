import { Suspense } from "react";
import { AmisVue } from "@/components/amis/amis-vue";
import { Skeleton } from "@/components/ui/skeleton";
import { lireAmis } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

export default function AmisPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full max-w-2xl rounded-xl" />}>
      <Amis />
    </Suspense>
  );
}

async function Amis() {
  await requireUser();
  return <AmisVue utilisateurs={await lireAmis()} />;
}
