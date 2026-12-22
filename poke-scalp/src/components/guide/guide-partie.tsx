import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRightIcon, ChevronDownIcon, LightbulbIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Une partie du guide : encadré orange qu'on déplie, avec son numéro devant le titre.
export function GuidePartie({ numero, titre, resume, children }: { numero: number; titre: string; resume: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-primary/40 bg-card transition-colors open:border-primary/70 hover:border-primary/70">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary tabular-nums">
          {numero}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{titre}</span>
          <span className="block text-xs text-muted-foreground">{resume}</span>
        </span>
        <ChevronDownIcon aria-hidden className="size-4 shrink-0 text-primary transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 border-t border-border px-4 py-4 text-sm text-muted-foreground">{children}</div>
    </details>
  );
}

// Une question (« Vendre un article ») et sa réponse.
export function Sujet({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium text-foreground">{titre}</h3>
      {children}
    </section>
  );
}

export function Etapes({ children }: { children: ReactNode }) {
  return <ol className="flex list-decimal flex-col gap-1.5 pl-5 marker:text-primary">{children}</ol>;
}

export function Points({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-primary">{children}</ul>;
}

// Nom d'un bouton, d'un onglet ou d'un champ, tel qu'il est écrit dans l'app.
export function Nom({ children }: { children: ReactNode }) {
  return <strong className="font-medium text-foreground">{children}</strong>;
}

export function Astuce({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 rounded-lg bg-muted/50 px-3 py-2.5">
      <LightbulbIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
      <span>{children}</span>
    </p>
  );
}

export function Ouvrir({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "outline" }), "h-11 self-start px-3 md:h-9")}>
      {children}
      <ArrowRightIcon />
    </Link>
  );
}
