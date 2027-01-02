"use client";

import { memo } from "react";
import { CheckIcon } from "lucide-react";
import { ArticlePhoto } from "@/components/article-photo";
import { Drapeau } from "@/components/drapeau";
import { FluxBadge } from "@/components/operations/operation-badges";
import { PrixTire } from "@/components/prix-tire";
import { couleurCote, estMitige, estTendance, valeurMarche } from "@/lib/cote";
import { formatDateMini, formatEuro, pluriel } from "@/lib/format";
import { libelleGradation } from "@/lib/gradation";
import type { InfosManquantes } from "@/lib/info-manquante";
import { prixVise } from "@/lib/prix-vise";
import { type LigneStock, dernierAchat, toutTire } from "@/lib/stock";
import { cn } from "@/lib/utils";
import { IconeInfoManquante } from "./info-manquante";
import { LignePrixVise } from "./prix-vise";

// Tuile d'un article du stock (aussi montrée en exemple dans le guide).
export const LigneTuile = memo(function LigneTuile({
  ligne,
  infos,
  avecFlux,
  avecReste = false,
  choisi,
  onToucher,
}: {
  ligne: LigneStock;
  infos: Promise<InfosManquantes>;
  avecFlux: boolean;
  // Ce qu'il manque pour atteindre le prix visé.
  avecReste?: boolean;
  // Pendant une sélection : la tuile est choisie, ou pas (undefined : pas de sélection en cours).
  choisi?: boolean;
  onToucher: (ligne: LigneStock) => void;
}) {
  const marche = valeurMarche(ligne);
  const mitige = estMitige(ligne.lots);
  const { atteint } = prixVise(ligne);
  // Prix visé atteint : tuile dorée, textes foncés pour rester lisibles.
  const discret = atteint ? "text-primary-foreground/80" : "text-muted-foreground";
  return (
    <li>
      <button
        type="button"
        onClick={() => onToucher(ligne)}
        aria-pressed={choisi}
        className={cn(
          "relative flex h-full w-full flex-col rounded-xl border px-3 pt-[15px] pb-[9px] text-left transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          atteint
            ? "tuile-or border-or-vif text-primary-foreground hover:brightness-105 [&_[data-slot=badge]]:border-primary-foreground/50 [&_[data-slot=badge]]:text-primary-foreground"
            : "border-border bg-card hover:border-primary/40 hover:bg-muted/40",
          choisi && "border-primary ring-2 ring-primary"
        )}
      >
        {choisi !== undefined && (
          <span
            aria-hidden
            className={cn(
              "absolute -top-2 -left-2 z-10 flex size-6 items-center justify-center rounded-full border-2",
              choisi ? "border-background bg-primary text-primary-foreground" : "border-muted-foreground bg-background"
            )}
          >
            {choisi && <CheckIcon className="size-3.5" strokeWidth={3} />}
          </span>
        )}
        {/* Date d'achat dans la marge du haut : elle ne prend aucune place, la tuile garde sa taille. */}
        <span className={cn("absolute top-[3px] right-3 text-[0.625rem] leading-none tabular-nums", discret)}>
          <span className="sr-only">Acheté le </span>
          {formatDateMini(dernierAchat(ligne))}
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className={cn("truncate text-xs", discret)}>
            {/* Random : le badge du flux suffit. */}
            {ligne.flux !== "random" && [ligne.type_libelle, ligne.sous_type_libelle, libelleGradation(ligne)].filter(Boolean).join(" · ")}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {ligne.langue !== "fr" && <Drapeau langue={ligne.langue} />}
            {avecFlux && <FluxBadge flux={ligne.flux} />}
          </span>
        </span>
        <span className="mt-1 line-clamp-2 text-sm font-medium">{ligne.nom}</span>
        {/* Bas de la card : prix à gauche, photo à droite dans tout l'espace libre (sans agrandir la card). */}
        <span className="flex flex-1 items-end gap-2">
          <span className="flex shrink-0 flex-col pt-3">
            {/* Même hauteur dans les deux cas : les tuiles restent alignées. */}
            <span className="flex h-7 items-center text-lg font-semibold whitespace-nowrap tabular-nums">
              {toutTire(ligne) ? (
                <PrixTire className={atteint ? "border-primary-foreground/80 text-primary-foreground" : undefined}>
                  {formatEuro(ligne.cout)}
                </PrixTire>
              ) : (
                formatEuro(ligne.cout)
              )}
            </span>
            {/* Prix du marché toujours sous le prix d'achat, même pas encore trouvé : les cards restent alignées. */}
            {ligne.flux !== "random" && (
              <span
                className={cn(
                  "flex items-center gap-1.5 text-xs font-medium whitespace-nowrap tabular-nums",
                  marche === null ? discret : couleurCote(marche, ligne.cout, mitige),
                  atteint && marche !== null && (mitige ? "text-[#6b3000]" : marche < ligne.cout ? "text-[#7a1416]" : "text-[#0b4a24]")
                )}
              >
                <span className="sr-only">Prix du marché : </span>
                {marche === null ? "— €" : `${estTendance(ligne.lots) ? "≈ " : ""}${formatEuro(marche)}`}
                <IconeInfoManquante lots={ligne.lots} infos={infos} className={atteint ? "text-primary-foreground" : undefined} />
              </span>
            )}
            <LignePrixVise ligne={ligne} avecReste={avecReste} />
            <span className={cn("text-xs", discret)}>{pluriel(ligne.quantite, "article")}</span>
          </span>
          {ligne.image_url && (
            <span className="relative -mr-1 -mb-1 min-w-0 flex-1 self-stretch">
              <ArticlePhoto url={ligne.image_url} />
            </span>
          )}
        </span>
      </button>
    </li>
  );
});
