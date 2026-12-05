"use client";

import Link from "next/link";
import { ChevronRightIcon, LayersIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatEuro, pluriel } from "@/lib/format";
import type { LotStock } from "@/lib/stock";
import { hrefAvec } from "@/lib/url";
import { OuvertureButton } from "./ouverture-button";

// Articles ouverts (hors stock), achat par achat : « Remettre en stock » annule une ouverture,
// et un lien mène à l'onglet Set de l'extension pour ajouter les cartes tirées.
// voirSet : déjà sur la page de l'extension, on y change simplement d'onglet.
export function OuvertsDialog({
  open,
  onClose,
  lots,
  retour,
  voirSet,
}: {
  open: boolean;
  onClose: () => void;
  lots: LotStock[];
  retour: string;
  voirSet?: () => void;
}) {
  const quantite = lots.reduce((s, l) => s + l.quantite_ouverte, 0);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ouverts · hors stock</DialogTitle>
          <DialogDescription>
            {pluriel(quantite, "article ouvert", "articles ouverts")} : sortis du stock, toujours comptés dans tes achats.
          </DialogDescription>
        </DialogHeader>
        {lots.length === 0 ? (
          <p className="text-sm text-muted-foreground">Plus aucun article ouvert.</p>
        ) : (
          <ul className="-mx-1 flex max-h-[60vh] flex-col divide-y divide-border overflow-y-auto px-1">
            {lots.map((lot) => {
              const nom = lot.nom_libre ?? lot.produit_nom;
              return (
                <li key={lot.id_operation} className="flex flex-col gap-2 py-3">
                  <Link
                    href={hrefAvec(`/operations/${lot.id_operation}`, {}, { retour })}
                    className="flex items-center gap-3 rounded-md text-sm transition-colors hover:text-primary"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{nom}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[lot.serie_libelle, formatDate(lot.date_operation), lot.source_libelle].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {lot.quantite_ouverte} × {formatEuro(lot.prix_unitaire)}
                    </span>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    <OuvertureButton
                      idOperation={lot.id_operation}
                      maximum={lot.quantite_ouverte}
                      nom={nom}
                      detail={`Achat du ${formatDate(lot.date_operation)} à ${formatEuro(lot.prix_unitaire)}`}
                      sens="remettre"
                    />
                    {lot.id_serie &&
                      (voirSet ? (
                        <button type="button" onClick={voirSet} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                          <LayersIcon />
                          Ajouter les cartes tirées
                        </button>
                      ) : (
                        <Link
                          href={hrefAvec(`/blocs/${lot.id_serie}`, {}, { flux: "set" })}
                          className={buttonVariants({ variant: "ghost", size: "sm" })}
                        >
                          <LayersIcon />
                          Ajouter les cartes tirées
                        </Link>
                      ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
