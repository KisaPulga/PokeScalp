"use client";

import { useState, useTransition } from "react";
import { Loader2Icon, RocketIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { arrondi } from "@/lib/fifo";
import { formatEuro } from "@/lib/format";
import { prixVise } from "@/lib/prix-vise";
import type { LigneStock } from "@/lib/stock";
import { cn } from "@/lib/utils";
import { viserAction } from "@/server/actions/cote.action";

// Ligne du prix visé sur une tuile du stock, seulement s'il est défini : grise, puis foncée sur la tuile dorée quand le prix est atteint.
// avecReste : ajoute ce qu'il manque pour l'atteindre.
export function LignePrixVise({ ligne, avecReste = false }: { ligne: LigneStock; avecReste?: boolean }) {
  const { vise, marche, atteint } = prixVise(ligne);
  if (vise === null) return null;
  return (
    <>
      <span
        className={cn(
          "flex w-fit items-center gap-1 text-xs whitespace-nowrap tabular-nums",
          atteint ? "font-bold" : "font-medium text-muted-foreground"
        )}
      >
        <RocketIcon aria-hidden className="size-3.5 shrink-0" />
        <span className="sr-only">{atteint ? "Prix visé atteint : " : "Prix visé : "}</span>
        {formatEuro(vise)}
        {/* La tuile affiche des totaux : le prix visé, lui, est celui d'un seul article. */}
        {ligne.quantite > 1 && "/u"}
      </span>
      {avecReste && !atteint && (
        <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
          {marche === null ? "sans prix marché" : `encore ${formatEuro(arrondi(vise - marche))}`}
        </span>
      )}
    </>
  );
}

// Réglage du prix visé, dans la fenêtre de détail d'un article.
export function ReglagePrixVise({ ligne }: { ligne: LigneStock }) {
  const { vise, marche, atteint } = prixVise(ligne);
  const [saisie, setSaisie] = useState(vise === null ? "" : String(vise).replace(".", ","));
  const [enCours, lancer] = useTransition();

  const enregistrer = (valeur: number | null) =>
    lancer(async () => {
      const result = await viserAction({ ids: ligne.lots.map((l) => l.id_operation), valeur });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (valeur === null) setSaisie("");
      toast.success(valeur === null ? "Prix visé effacé" : "Prix visé enregistré");
    });

  const valider = () => {
    const texte = saisie.replace(/\s/g, "").replace(",", ".");
    // Champ vidé : le prix visé est effacé.
    if (!texte) {
      if (vise !== null) enregistrer(null);
      return;
    }
    const valeur = arrondi(Number(texte));
    if (!Number.isFinite(valeur) || valeur <= 0) toast.error("Montant invalide");
    else enregistrer(valeur);
  };

  return (
    <form
      className={cn("flex flex-col gap-2 rounded-lg border p-3", atteint ? "border-primary/60 bg-primary/8" : "border-border")}
      onSubmit={(e) => {
        e.preventDefault();
        valider();
      }}
    >
      <label htmlFor="prix-vise" className="flex items-center gap-2 text-sm font-medium">
        <RocketIcon aria-hidden className="size-4 text-primary" />
        Prix visé{ligne.quantite > 1 && " à l'unité"}
      </label>
      <span className="flex gap-2">
        <Input
          id="prix-vise"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00 €"
          aria-describedby="prix-vise-aide"
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="outline" disabled={enCours}>
          {enCours ? <Loader2Icon className="animate-spin" /> : "OK"}
        </Button>
        {vise !== null && (
          <Button type="button" variant="ghost" disabled={enCours} onClick={() => enregistrer(null)}>
            Effacer
          </Button>
        )}
      </span>
      <p id="prix-vise-aide" className={cn("text-xs", atteint ? "font-medium text-primary" : "text-muted-foreground")}>
        {vise === null
          ? "À combien tu veux le vendre."
          : marche === null
            ? "Pas de prix du marché pour l'instant : l'app ne peut pas te prévenir."
            : atteint
              ? `Prix atteint ! Marché : ${formatEuro(marche)}.`
              : `Marché : ${formatEuro(marche)}, encore ${formatEuro(arrondi(vise - marche))}.`}
      </p>
    </form>
  );
}
