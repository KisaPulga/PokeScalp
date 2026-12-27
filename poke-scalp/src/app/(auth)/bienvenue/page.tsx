import type { Metadata } from "next";
import Image from "next/image";
import { BienvenueForm } from "@/components/bienvenue/bienvenue-form";
import { NomApp } from "@/components/layout/logo";
import { SignOutButton } from "@/components/layout/sign-out-button";

export const metadata: Metadata = { title: "Bienvenue | PokeScalp" };

// Première visite d'un nouveau compte. src/proxy.ts y envoie tant qu'elle n'est pas terminée, et jamais après.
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
      <BienvenueForm />
      <div className="flex justify-center">
        <SignOutButton />
      </div>
    </div>
  );
}
