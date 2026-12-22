import Link from "next/link";
import { LienEnCours } from "@/components/lien-en-cours";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const lien = (cible: number, actif: boolean, children: React.ReactNode, label: string) =>
    actif ? (
      <Link
        href={href(cible)}
        prefetch
        aria-label={label}
        className={cn(buttonVariants({ variant: "outline", size: "icon-lg" }), "has-data-en-cours:opacity-50")}
      >
        {children}
        <LienEnCours />
      </Link>
    ) : (
      <span aria-hidden className={cn(buttonVariants({ variant: "outline", size: "icon-lg" }), "pointer-events-none opacity-40")}>
        {children}
      </span>
    );

  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-center gap-3">
      {lien(page - 1, page > 1, <ChevronLeftIcon />, "Page précédente")}
      <span className="text-sm text-muted-foreground tabular-nums">
        Page {page} / {pages}
      </span>
      {lien(page + 1, page < pages, <ChevronRightIcon />, "Page suivante")}
    </nav>
  );
}
