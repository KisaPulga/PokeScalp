"use client";

import { use, useState, useTransition } from "react";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import type { SelectOption } from "@/components/forms/select-field";
import { SourceCombobox, useSource } from "@/components/operations/source-combobox";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { arrondi, totalLie } from "@/lib/fifo";
import { aujourdhui, formatEuro, formatEuroSigne, pluriel } from "@/lib/format";
import { achatsVendus, coutAffiche } from "@/lib/selection";
import type { LigneStock } from "@/lib/stock";
import { cn } from "@/lib/utils";
import { vendreArticlesAction } from "@/server/actions/operation.action";
import { LigneArticle } from "./ligne-article";

const prixValide = (prix: number) => Number.isFinite(prix) && prix >= 0;

// Vente de tous les articles choisis : même date et même source, un prix par article.
export function VenteGroupee({
  lignes,
  sources,
  quantites,
  onQuantite,
  prix,
  onPrix,
  onVendu,
}: {
  lignes: LigneStock[];
  sources: Promise<SelectOption[]>;
  quantites: (ligne: LigneStock) => number;
  onQuantite: (ligne: LigneStock, quantite: number) => void;
  prix: (ligne: LigneStock) => number;
  onPrix: (ligne: LigneStock, prix: number) => void;
  onVendu: () => void;
}) {
  const options = use(sources);
  const [date, setDate] = useState(aujourdhui);
  const [idSource, setIdSource] = useState("");
  const source = useSource({ options, value: idSource, onChange: setIdSource });
  const [verifie, setVerifie] = useState(false);
  const [enCours, lancer] = useTransition();

  const articles = lignes.map((ligne) => {
    const quantite = quantites(ligne);
    const vendus = achatsVendus(ligne, quantite, date);
    const liens = vendus.map((v) => ({ id_operation_achat: v.lot.id_operation, quantite: v.quantite }));
    return { ligne, quantite, vendus, liens, prix: prix(ligne), tropTot: totalLie(liens) < quantite };
  });
  const complet = articles.every((a) => prixValide(a.prix) && !a.tropTot);
  const total = arrondi(articles.reduce((s, a) => s + (prixValide(a.prix) ? a.prix * a.quantite : 0), 0));
  const benefice = arrondi(total - articles.reduce((s, a) => s + coutAffiche(a.vendus), 0));
  const booster = articles.some((a) => a.vendus.some((v) => v.lot.booster !== null));

  const confirmer = () => {
    const sansSource = !idSource && !source.ajout && !source.connue;
    if (!complet || sansSource || !date) {
      setVerifie(true);
      toast.error(sansSource ? "Choisis une source" : "Vérifie les champs en rouge");
      return;
    }
    lancer(async () => {
      const id_source = await source.valider();
      if (!id_source) return;
      const result = await vendreArticlesAction({
        date_operation: date,
        id_source,
        ventes: articles.map((a) => ({ prix_unitaire: arrondi(a.prix), liens: a.liens })),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(pluriel(articles.length, "vente enregistrée", "ventes enregistrées"));
      onVendu();
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Vendre {pluriel(lignes.length, "article")}</DialogTitle>
        <DialogDescription>Même date et même source pour tous.</DialogDescription>
      </DialogHeader>
      <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4">
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="ventes-date" className="font-medium">
              Date
            </label>
            <Input id="ventes-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={verifie && !date} className="h-11 md:h-10" />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="ventes-source" className="font-medium">
              Source
            </label>
            <SourceCombobox id="ventes-source" source={source} invalid={verifie && !idSource} />
          </div>
        </div>
        <ul className="flex flex-col divide-y divide-border">
          {articles.map((a, i) => (
            <LigneArticle
              key={a.ligne.cle}
              id={`vente-${i}`}
              ligne={a.ligne}
              // Date trop tôt : le prix d'achat reste affiché, l'erreur l'explique.
              vendus={a.tropTot ? achatsVendus(a.ligne, a.quantite) : a.vendus}
              quantite={a.quantite}
              onQuantite={(q) => onQuantite(a.ligne, q)}
              libellePrix="Vendu"
              prix={a.prix}
              benefice={prixValide(a.prix) && !a.tropTot ? arrondi(a.prix * a.quantite - coutAffiche(a.vendus)) : undefined}
              onPrix={(p) => onPrix(a.ligne, p)}
              erreur={
                a.tropTot && date
                  ? "Tu n'avais pas encore cet article à cette date"
                  : verifie && !prixValide(a.prix)
                    ? "Indique un prix"
                    : undefined
              }
            />
          ))}
        </ul>
        {booster && (
          <p className="pb-1 text-xs text-muted-foreground">
            Cartes de booster : le dashboard compte tout le prix de vente en bénéfice.
          </p>
        )}
      </div>
      <DialogFooter className="flex-col sm:flex-col">
        <p className="flex justify-between gap-3">
          <span className="text-muted-foreground">
            Total : <span className="font-medium text-foreground tabular-nums">{formatEuro(total)}</span>
          </span>
          {complet && (
            <span className="text-muted-foreground">
              Bénéfice :{" "}
              <span className={cn("font-medium tabular-nums", benefice > 0 && "text-success", benefice < 0 && "text-loss")}>{formatEuroSigne(benefice)}</span>
            </span>
          )}
        </p>
        <Button type="button" size="lg" className="h-11 md:h-10" disabled={enCours} onClick={confirmer}>
          {enCours && <Loader2Icon className="animate-spin" />}
          Confirmer
        </Button>
      </DialogFooter>
    </>
  );
}
