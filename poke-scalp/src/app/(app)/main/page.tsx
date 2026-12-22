import { Suspense } from "react";
import Link from "next/link";
import { BookOpenIcon, LayoutDashboardIcon, PlusIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { requireUser, userService } from "@/server/services/user.service";

// Page d'accueil : une carte de bienvenue et ses raccourcis. Les explications sont dans le guide (/guide).
export default function MainPage() {
  return (
    <section className="max-w-3xl rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/15 via-card to-card p-6 sm:p-8">
      <Suspense fallback={<Skeleton className="h-5 w-32" />}>
        <Salutation />
      </Suspense>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
        Suis tes achats et ventes Pokémon, <span className="text-primary">sans te perdre dans les chiffres</span>
      </h1>
      <p className="mt-3 text-sm text-muted-foreground sm:text-base">
        Ce que tu as payé, ce qu&apos;il te reste et ce que tu as vraiment gagné.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Link href={NEW_OPERATION_HREF} className={cn(buttonVariants({ size: "lg" }), "col-span-2 h-11 sm:col-span-1")}>
          <PlusIcon />
          Ajouter une opération
        </Link>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11")}>
          <LayoutDashboardIcon className="text-primary" />
          Mes stats
        </Link>
        <Link href="/guide" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11")}>
          <BookOpenIcon className="text-primary" />
          Guide débutant
        </Link>
      </div>
    </section>
  );
}

async function Salutation() {
  const user = await requireUser();
  const { pseudo } = await userService.getProfil(user.id);
  return <p className="text-sm font-medium text-primary">Salut {pseudo} 👋</p>;
}
