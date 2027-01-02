import { ChevronRightIcon } from "lucide-react";
import { LienPrepare } from "@/components/lien-prepare";
import { PrixTire } from "@/components/prix-tire";
import { formatDate, formatEuro, formatEuroSigne } from "@/lib/format";
import { TYPE_AUTRE } from "@/lib/labels";
import { Drapeau } from "@/components/drapeau";
import { beneficeOperation, nomOperation, sousTitre } from "@/lib/operation";
import { arrondi } from "@/lib/fifo";
import { prixReel } from "@/lib/prix-booster";
import { hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";
import type { Views } from "@/types/database.types";
import { FluxBadge, PendingBadge, TypeBadge } from "./operation-badges";

type Detail = Views<"operation_detail">;

function Resume({ operation }: { operation: Detail }) {
  if (operation.type_operation === "achat") {
    const restant = operation.quantite_restante ?? 0;
    return <span>{restant === 0 ? "tout vendu" : `${restant} en stock`}</span>;
  }
  const benefice = beneficeOperation(operation);
  const sansAchat = operation.quantite - (operation.quantite_liee ?? 0);
  return (
    <span>
      {benefice !== null && (
        <span className={cn(benefice > 0 && "text-success", benefice < 0 && "text-loss")}>{formatEuroSigne(benefice)}</span>
      )}
      {benefice !== null && sansAchat > 0 && " · "}
      {sansAchat > 0 && <span>{sansAchat} sans achat</span>}
    </span>
  );
}

// Liste d'opérations (cartes cliquables, lisibles sur mobile comme sur ordinateur).
// retour : page où ramènent ensuite une modification ou une suppression (ex. l'extension), sinon l'historique.
export function OperationList({ operations, retour }: { operations: Detail[]; retour?: string }) {
  return (
    <ul className="flex flex-col gap-2">
      {operations.map((o) => (
        <li key={o.id_operation}>
          <LienPrepare
            href={hrefAvec(`/operations/${o.id_operation}`, {}, { retour })}
            className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <TypeBadge type={o.type_operation} />
                <FluxBadge flux={o.flux} />
                {o.langue !== "fr" && <Drapeau langue={o.langue} />}
                {o.produit_statut === "pending" && o.type_libelle !== TYPE_AUTRE && <PendingBadge />}
              </div>
              <p className="mt-1.5 truncate font-medium">{nomOperation(o)}</p>
              <p className="truncate text-xs text-muted-foreground">
                {sousTitre(o)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatDate(o.date_operation)} · {o.source_libelle}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-semibold tabular-nums">
                {o.prix_booster !== null ? (
                  <PrixTire>{formatEuro(arrondi(o.quantite * prixReel(o)))}</PrixTire>
                ) : (
                  formatEuro(arrondi(o.quantite * prixReel(o)))
                )}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {o.quantite} × {formatEuro(prixReel(o))}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                <Resume operation={o} />
              </p>
            </div>
            <ChevronRightIcon className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
          </LienPrepare>
        </li>
      ))}
    </ul>
  );
}
