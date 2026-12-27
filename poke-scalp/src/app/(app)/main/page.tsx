import { Suspense } from "react";
import Link from "next/link";
import { BookOpenIcon, LayoutDashboardIcon, PlusIcon } from "lucide-react";
import { BilanCarte } from "@/components/accueil/bilan-carte";
import { PrixAtteints } from "@/components/accueil/prix-atteints";
import { ValeurCollection } from "@/components/accueil/valeur-collection";
import { RankCard } from "@/components/ranks/rank-card";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import { lignesAtteintes } from "@/lib/prix-vise";
import { cn } from "@/lib/utils";
import { lireBilan, lireProfil, lireStock, lireValeurCollection } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

// Page d'accueil : la carte de bienvenue et ses raccourcis, le niveau, puis le bilan (dashboard simplifié). Les explications sont dans le guide (/guide).
export default function MainPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Suspense fallback={null}>
        <Atteints />
      </Suspense>
      <section className="rounded-2xl border border-primary/35 bg-gradient-to-br from-primary/15 via-card to-card p-6 sm:p-8">
        <Suspense fallback={<Skeleton className="h-5 w-32" />}>
          <Salutation />
        </Suspense>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
          Suis tes achats et ventes Pokémon, <span className="text-primary">sans te perdre dans les chiffres</span>
        </h1>
        <p className="mt-3 text-sm text-platine sm:text-base">
          Ce que tu as payé, ce qu&apos;il te reste et ce que tu as vraiment gagné.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3">
          <Link href={NEW_OPERATION_HREF} className={cn(buttonVariants({ variant: "or", size: "lg" }), "col-span-2 h-11 sm:col-span-1")}>
            <PlusIcon />
            Ajouter une opération
          </Link>
          <Link href="/dashboard" prefetch className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11")}>
            <LayoutDashboardIcon className="text-primary" />
            Mes stats
          </Link>
          <Link href="/guide" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11")}>
            <BookOpenIcon className="text-primary" />
            Guide débutant
          </Link>
        </div>
      </section>
      <Suspense fallback={<Skeleton className="h-32 w-full rounded-2xl" />}>
        <RankCard />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
        <Bilan />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-2xl" />}>
        <Collection />
      </Suspense>
    </div>
  );
}

async function Salutation() {
  const user = await requireUser();
  const { pseudo } = await lireProfil(user.id);
  return <p className="text-sm font-medium text-primary">Salut {pseudo} 👋</p>;
}

// Rien tant qu'aucun prix visé n'est atteint.
async function Atteints() {
  await requireUser();
  const lignes = lignesAtteintes(await lireStock());
  return lignes.length > 0 ? <PrixAtteints lignes={lignes} /> : null;
}

// Rien tant que la collection est vide.
async function Collection() {
  await requireUser();
  const points = await lireValeurCollection();
  return points.length > 0 ? <ValeurCollection points={points} /> : null;
}

async function Bilan() {
  const user = await requireUser();
  const [{ benefice, nonVendu }, { random_actif: randomActif }] = await Promise.all([lireBilan(), lireProfil(user.id)]);
  return <BilanCarte benefice={benefice} nonVendu={nonVendu} randomActif={randomActif} />;
}
