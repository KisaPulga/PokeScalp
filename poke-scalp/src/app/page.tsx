import Image from "next/image";
import Link from "next/link";
import { ChartColumnIcon, PackageIcon, UsersIcon } from "lucide-react";
import { NomApp } from "@/components/layout/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FEATURES = [
  { icon: PackageIcon, title: "Stock", text: "Achats, ventes et stock restant, en Scalp comme en Collection." },
  { icon: ChartColumnIcon, title: "Rentabilité", text: "Bénéfice et ROI calculés vente par vente, sans prix moyen." },
  { icon: UsersIcon, title: "Groupes", text: "Compare tes résultats avec tes amis, sans dévoiler tes opérations." },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col items-center justify-center gap-10 px-6 py-12 text-center">
      <div className="flex flex-col items-center gap-5">
        <Image src="/logo-grand.webp" alt="Logo PokeScalp" width={411} height={358} unoptimized priority className="flotte h-32 w-auto sm:h-40" />
        <div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            <NomApp />
          </h1>
          <p className="mt-3 text-platine sm:text-lg">
            Le portefeuille de tes articles Pokémon : achats, ventes, stock et rentabilité au même endroit.
          </p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Link href="/signin" className={cn(buttonVariants({ variant: "or", size: "lg" }), "h-11 px-6")}>
            Se connecter
          </Link>
          <Link href="/signup" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-6")}>
            S&apos;inscrire
          </Link>
        </div>
      </div>
      <ul className="grid w-full gap-3 text-left sm:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="rounded-xl border border-border bg-card p-4">
            <Icon className="mb-2 size-5 text-primary" />
            <p className="font-medium">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
