"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { ArticlePhoto } from "@/components/article-photo";
import { NumberInput } from "@/components/forms/number-field";
import { Button } from "@/components/ui/button";
import { formatEuro, formatEuroSigne } from "@/lib/format";
import { sousTitre } from "@/lib/operation";
import { type achatsVendus, coutAffiche } from "@/lib/selection";
import type { LigneStock } from "@/lib/stock";
import { cn } from "@/lib/utils";

// Un article choisi : ce qu'il a coûté à gauche, le prix à écrire à droite.
export function LigneArticle({
  id,
  ligne,
  vendus,
  quantite,
  onQuantite,
  libellePrix,
  prix,
  onPrix,
  benefice,
  erreur,
}: {
  id: string;
  ligne: LigneStock;
  vendus: ReturnType<typeof achatsVendus>;
  quantite: number;
  onQuantite: (quantite: number) => void;
  libellePrix: string;
  prix: number;
  onPrix: (prix: number) => void;
  // Prix à écrire moins le coût affiché, pour la quantité choisie. Absent : rien n'est affiché.
  benefice?: number;
  erreur?: string;
}) {
  const calcule = vendus.some((v) => v.lot.booster !== null);
  return (
    <li className="flex flex-col gap-1.5 py-3">
      <div className="flex items-center gap-3">
        {ligne.image_url && (
          <span className="relative h-14 w-10 shrink-0">
            <ArticlePhoto url={ligne.image_url} />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 font-medium break-words">{ligne.nom}</span>
          <span className="truncate text-xs text-muted-foreground">{sousTitre(ligne)}</span>
          <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
            <span>
              {calcule ? "Prix calculé" : "Achat"} : <span className="text-foreground">{formatEuro(coutAffiche(vendus))}</span>
            </span>
            {benefice !== undefined && (
              <span>
                {calcule ? "Bénéfice sur la carte" : "Bénéfice"} :{" "}
                <span className={cn("font-medium", benefice > 0 && "text-success", benefice < 0 && "text-loss")}>
                  {formatEuroSigne(benefice)}
                </span>
              </span>
            )}
          </span>
        </div>
        <div className="flex w-28 shrink-0 flex-col gap-1">
          <label htmlFor={id} className="text-xs text-muted-foreground">
            {libellePrix}
            {ligne.quantite > 1 && " (l'unité)"}
            <span className="sr-only"> pour {ligne.nom}</span>
          </label>
          <NumberInput id={id} value={prix} onChange={onPrix} invalid={erreur !== undefined} decimal suffix="€" placeholder="0,00" />
        </div>
      </div>
      {ligne.quantite > 1 && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={`Un de moins : ${ligne.nom}`}
            disabled={quantite <= 1}
            onClick={() => onQuantite(quantite - 1)}
          >
            <MinusIcon />
          </Button>
          <span aria-live="polite" className="tabular-nums">
            {quantite} sur {ligne.quantite}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={`Un de plus : ${ligne.nom}`}
            disabled={quantite >= ligne.quantite}
            onClick={() => onQuantite(quantite + 1)}
          >
            <PlusIcon />
          </Button>
        </div>
      )}
      {erreur && <p className="text-xs text-destructive">{erreur}</p>}
    </li>
  );
}
