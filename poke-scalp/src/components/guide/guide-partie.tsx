import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRightIcon, ChevronDownIcon, PlusIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Une partie du guide : encadré orange qu'on déplie, avec son numéro devant le titre.
export function GuidePartie({ numero, titre, resume, children }: { numero: number; titre: string; resume: string; children: ReactNode }) {
  return (
    <details className="group/partie rounded-xl border border-primary/40 bg-card transition-colors open:border-primary/70 hover:border-primary/70">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary tabular-nums transition-colors group-open/partie:bg-primary group-open/partie:text-primary-foreground">
          {numero}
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

// Étapes à suivre, reliées par un trait.
export function Etapes({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col [counter-reset:etape]">{children}</ol>;
}

export function Etape({ titre, children }: { titre: string; children?: ReactNode }) {
  return (
    <li className="relative pb-4 pl-9 [counter-increment:etape] before:absolute before:top-0 before:left-0 before:flex before:size-6 before:items-center before:justify-center before:rounded-full before:border before:border-primary/50 before:text-xs before:font-semibold before:text-primary before:content-[counter(etape)] after:absolute after:top-7 after:bottom-1 after:left-3 after:w-px after:bg-primary/25 last:pb-0 last:after:hidden">
      <p className="pt-0.5 font-medium text-foreground">{titre}</p>
      {children && <p className="mt-0.5">{children}</p>}
    </li>
  );
}

// Questions repliées : seulement le titre est visible, la réponse s'ouvre au toucher.
export function Questions({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border rounded-lg border border-border">{children}</div>;
}

export function Question({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <details className="group/question">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 text-foreground outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        {titre}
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
