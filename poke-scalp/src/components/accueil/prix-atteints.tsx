import { ChevronRightIcon, RocketIcon } from "lucide-react";
import Link from "next/link";
import { formatEuro, pluriel } from "@/lib/format";
import { prixVise } from "@/lib/prix-vise";
import type { LigneStock } from "@/lib/stock";

const MAXIMUM = 3;

// Accueil : articles dont le prix du marché a atteint le prix visé. Mène au stock, filtré sur eux.
export function PrixAtteints({ lignes }: { lignes: LigneStock[] }) {
  const reste = lignes.length - MAXIMUM;
  return (
    <Link
      href="/stock?vise=1"
      className="group flex items-center gap-4 rounded-2xl border border-primary/60 bg-primary/8 p-4 transition-colors outline-none hover:bg-primary/12 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-5"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15">
        <RocketIcon aria-hidden className="size-5 text-primary" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          {pluriel(lignes.length, "article a atteint ton prix", "articles ont atteint ton prix")}
        </span>
        {lignes.slice(0, MAXIMUM).map((ligne) => (
          <span key={ligne.cle} className="mt-1 flex justify-between gap-3 text-sm text-muted-foreground">
            <span className="truncate">{ligne.nom}</span>
            <span className="shrink-0 font-medium text-success tabular-nums">{formatEuro(prixVise(ligne).marche ?? 0)}</span>
          </span>
        ))}
        {reste > 0 && <span className="mt-1 block text-xs text-muted-foreground">et {pluriel(reste, "autre")}</span>}
      </span>
      <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
