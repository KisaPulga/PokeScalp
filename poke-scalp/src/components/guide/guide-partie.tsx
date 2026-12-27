import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRightIcon, ChevronDownIcon, type LucideIcon, PlusIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Une partie du guide : encadré doré qu'on déplie, avec l'icône de son onglet devant le titre.
export function GuidePartie({
  icone: Icone,
  titre,
  resume,
  children,
}: {
  icone: LucideIcon;
  titre: string;
  resume: string;
  children: ReactNode;
}) {
  return (
    <details className="group/partie rounded-xl border border-primary/40 bg-card transition-colors open:border-primary/70 hover:border-primary/70">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary transition-colors group-open/partie:bg-primary group-open/partie:text-primary-foreground">
          <Icone aria-hidden className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{titre}</span>
          <span className="block text-xs text-muted-foreground">{resume}</span>
        </span>
        <ChevronDownIcon aria-hidden className="size-4 shrink-0 text-primary transition-transform group-open/partie:rotate-180" />
      </summary>
      <div className="flex flex-col gap-5 border-t border-border px-4 py-4 text-sm text-muted-foreground group-open/partie:animate-in group-open/partie:duration-300 group-open/partie:fade-in group-open/partie:slide-in-from-top-2 motion-reduce:animate-none">
        {children}
      </div>
    </details>
  );
}

// Ce qu'on peut faire : une icône, une action, une phrase courte.
export function Points({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-4">{children}</ul>;
}

export function Point({ icone: Icone, titre, children }: { icone: LucideIcon; titre: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <Icone aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-foreground">{titre}</p>
        <p className="mt-0.5">{children}</p>
      </div>
    </li>
  );
}

// Questions repliées : seulement le titre est visible, la réponse s'ouvre au toucher.
export function Questions({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border rounded-lg border border-border">{children}</div>;
}

export function Question({ icone: Icone, titre, children }: { icone?: LucideIcon; titre: string; children: ReactNode }) {
  return (
    <details className="group/question">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 text-foreground outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        {Icone && <Icone aria-hidden className="size-5 shrink-0 text-primary" />}
        <span className="min-w-0 flex-1">{titre}</span>
        <PlusIcon aria-hidden className="size-4 shrink-0 text-primary transition-transform group-open/question:rotate-45" />
      </summary>
      <div className="px-3 pb-3 group-open/question:animate-in group-open/question:fade-in motion-reduce:animate-none">{children}</div>
    </details>
  );
}

// Nom d'un bouton, d'un onglet ou d'un champ, tel qu'il est écrit dans l'app.
export function Nom({ children }: { children: ReactNode }) {
  return <strong className="font-medium text-foreground">{children}</strong>;
}

export function Ouvrir({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(buttonVariants({ size: "lg" }), "h-11 w-full sm:w-fit sm:px-4")}>
      {children}
      <ArrowRightIcon />
    </Link>
  );
}
