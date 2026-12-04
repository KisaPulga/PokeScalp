import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatDate, formatEuro, pluriel } from "@/lib/format";
import type { LigneStock } from "@/lib/operation";
import { FluxBadge } from "./operation-badges";

// Stock par produit, avec le détail des lots d'achat (quantité restante × prix d'achat réel).
export function StockList({ lignes }: { lignes: LigneStock[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {lignes.map((ligne) => (
        <li key={ligne.cle}>
          <Card className="gap-0 p-0">
            <div className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <FluxBadge flux={ligne.flux} />
                <p className="mt-1.5 truncate font-medium">{ligne.nom}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {[ligne.nom !== ligne.produit_nom ? ligne.produit_nom : null, ligne.serie_libelle, ligne.type_libelle]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold tabular-nums">{formatEuro(ligne.valeur)}</p>
                <p className="text-xs text-muted-foreground">{pluriel(ligne.quantite, "article")}</p>
              </div>
            </div>
            <ul className="divide-y divide-border border-t border-border">
              {ligne.lots.map((lot) => (
                <li key={lot.id_operation}>
                  <Link
                    href={`/operations/${lot.id_operation}`}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/40"
                  >
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      Acheté le {formatDate(lot.date_operation)} · {lot.source_libelle}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {lot.quantite_restante} × {formatEuro(lot.prix_unitaire)}
                    </span>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </li>
      ))}
    </ul>
  );
}
