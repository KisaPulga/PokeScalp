"use client";

import { useState, useTransition } from "react";
import { ClockIcon, ExternalLinkIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { couleurCote, coteDeLigne, dateDuPrix, estMitige, retientFr } from "@/lib/cote";
import { arrondi } from "@/lib/fifo";
import { formatDate, formatEuro, pluriel } from "@/lib/format";
import { libelleGradation } from "@/lib/gradation";
import type { LigneStock } from "@/lib/stock";
import { cn } from "@/lib/utils";
import { estimerAction } from "@/server/actions/cote.action";

// Prix du marché d'un article, dans sa fenêtre de détail : annonce française la moins chère, tendance toutes langues
// et ventes eBay, en vert au-dessus du prix d'achat, en rouge en dessous, en orange entre deux achats. Carte gradée, ou article
// sans prix en ligne : valeur saisie à la main.
export function PrixMarche({ ligne }: { ligne: LigneStock }) {
  // Random n'a pas de prix du marché.
  if (ligne.flux === "random") return null;
  const cote = coteDeLigne(ligne);
  // Un prix trouvé en ligne plus tard remplace la valeur écrite à la main.
  if (ligne.id_gradation !== null || !cote || cote.prix === null) return <Estimation key={ligne.cle} ligne={ligne} />;
  const lignes = [
    // L'annonce française n'a de sens que pour un article français. Remplacée par la tendance, elle est trop ancienne.
    ...(ligne.langue === "fr" && (cote.prix_fr === null || retientFr(cote)) ? [{ nom: "Annonce FR la moins chère", prix: cote.prix_fr, precision: null }] : []),
    { nom: "Tendance toutes langues", prix: cote.tendance, precision: null },
    ...(ligne.langue === "fr"
      ? [{ nom: "Ventes eBay FR", prix: cote.ebay_fr, precision: cote.ebay_fr_ventes ? pluriel(cote.ebay_fr_ventes, "vente") : null }]
      : []),
  ];
  const date = dateDuPrix(cote);
  return (
    <div className="flex flex-col gap-2">
      <dl className="flex flex-col gap-1.5">
        {lignes.map(({ nom, prix, precision }) => (
          <div key={nom}>
            <dt className="text-xs text-muted-foreground">
              {nom}
              {precision && ` · ${precision}`}
            </dt>
            <dd
              className={cn(
                "text-sm font-semibold tabular-nums",
                prix === null ? "font-normal text-muted-foreground" : couleurCote(arrondi(prix * ligne.quantite), ligne.cout, estMitige(ligne.lots, prix))
              )}
            >
              {prix === null ? "Pas de prix" : formatEuro(prix)}
              {prix !== null && ligne.quantite > 1 && <span className="font-normal text-muted-foreground"> l&apos;unité</span>}
            </dd>
          </div>
        ))}
      </dl>
      {ligne.langue === "fr" && cote.prix !== null && !retientFr(cote) && (
        <p className="text-xs text-muted-foreground">≈ Tendance utilisée, prix indicatif.</p>
      )}
      {date && <DatePrix texte={`Prix du ${formatDate(date)}`} />}
      <p className="text-[0.6875rem] text-muted-foreground">
        {ligne.type_libelle !== "Carte" || retientFr(cote) ? (
          <>
            Data:{" "}
            <a href="https://valotcg.com" target="_blank" rel="noreferrer" className="underline underline-offset-2">
              ValoTCG
            </a>
          </>
        ) : (
          "Source : TCGdex"
        )}
      </p>
    </div>
  );
}

function DatePrix({ texte }: { texte: string }) {
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[0.6875rem] text-muted-foreground">
      <ClockIcon className="size-3" />
      {texte}
    </span>
  );
}

function Estimation({ ligne }: { ligne: LigneStock }) {
  const cote = coteDeLigne(ligne);
  const actuelle = cote?.estimation ?? null;
  const [saisie, setSaisie] = useState(actuelle === null ? "" : String(actuelle).replace(".", ","));
  const [enCours, lancer] = useTransition();
  const gradation = libelleGradation(ligne);
  const nom = ligne.nom.replace(/grad[ée]e?/gi, "").trim();
  const ventes = `https://www.ebay.fr/sch/i.html?${new URLSearchParams({ _nkw: `${nom} ${gradation ?? ""}`.trim(), LH_Sold: "1", LH_Complete: "1" })}`;

  const gradee = ligne.id_gradation !== null;

  const enregistrer = () => {
    const texte = saisie.replace(/\s/g, "").replace(",", ".");
    // Sans gradation, vider le champ efface la valeur.
    const effacer = !texte && !gradee && actuelle !== null;
    const valeur = effacer ? null : Number(texte);
    if ((!texte && !effacer) || !Number.isFinite(valeur ?? 0)) {
      toast.error("Montant invalide");
      return;
    }
    lancer(async () => {
      // La même carte peut venir de plusieurs achats : chacun reçoit la valeur.
      for (const lot of ligne.lots) {
        const result = await estimerAction({ id_operation: lot.id_operation, valeur });
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
      }
      toast.success(effacer ? "Valeur effacée" : "Valeur enregistrée");
    });
  };

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        enregistrer();
      }}
    >
      {!gradee && actuelle === null && <p className="text-xs text-muted-foreground">Pas de prix en ligne. Écris le tien :</p>}
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {ligne.quantite > 1 ? "Valeur estimée à l'unité (€)" : "Valeur estimée (€)"}
        <span className="flex gap-2">
          <Input
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            inputMode="decimal"
            placeholder="0,00"
            className={cn("min-w-0 flex-1", actuelle !== null && couleurCote(arrondi(actuelle * ligne.quantite), ligne.cout, estMitige(ligne.lots, actuelle)))}
          />
          <Button type="submit" variant="outline" disabled={enCours}>
            {enCours ? <Loader2Icon className="animate-spin" /> : "OK"}
          </Button>
        </span>
      </label>
      {cote?.estimation_date && <DatePrix texte={`Estimé le ${formatDate(cote.estimation_date)}`} />}
      <a
        href={ventes}
        target="_blank"
        rel="noreferrer"
        className="inline-flex w-fit items-center gap-1 text-xs text-primary underline-offset-2 hover:underline"
      >
        Voir les ventes eBay
        <ExternalLinkIcon className="size-3" />
      </a>
    </form>
  );
}
