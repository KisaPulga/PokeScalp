import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { BienvenueForm } from "@/components/bienvenue/bienvenue-form";
import { NomApp } from "@/components/layout/logo";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Skeleton } from "@/components/ui/skeleton";
import { lireADuRandom, lireProfil } from "@/server/lectures";
import { requireUser } from "@/server/services/user.service";

export const metadata: Metadata = { title: "Bienvenue | PokeScalp" };

// Chaque compte y passe une fois, anciens compris. src/proxy.ts y envoie tant qu'elle n'est pas terminée, et jamais après.
// Pas de lien vers l'app ici : il ramènerait sur cette page.
export default function BienvenuePage() {
  return (
    <div className="flex w-full max-w-lg flex-col gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Image src="/logo-petit.webp" alt="" width={114} height={99} unoptimized priority className="h-20 w-auto" />
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Bienvenue sur <NomApp />
        </h1>
        <p className="text-sm text-muted-foreground">Trois choix rapides, et l&apos;app est prête pour toi.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-[34rem] w-full rounded-xl" />}>
        <Choix />
      </Suspense>
      <div className="flex justify-center">
        <SignOutButton />
      </div>
    </div>
  );
}

// Pseudo donné d'office à l'inscription (trigger SQL handle_new_user) : à remplacer, donc pas proposé.
const PSEUDO_PROVISOIRE = /^joueur_[0-9a-f]{6}$/;

// Un ancien compte retrouve ses réglages actuels.
async function Choix() {
  const user = await requireUser();
  const [profil, aDuRandom] = await Promise.all([lireProfil(user.id), lireADuRandom()]);
  return (
    <BienvenueForm
      pseudo={PSEUDO_PROVISOIRE.test(profil.pseudo) ? undefined : profil.pseudo}
      random={profil.random_actif}
      randomBloque={profil.random_actif && aDuRandom}
    />
  );
}
