"use client";

import { useEffect, useState } from "react";
import { CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { type NumeroCarte, achatsVendus, coutAffiche, texteAnnonce } from "@/lib/selection";
import { arrondi } from "@/lib/fifo";
import type { LigneStock } from "@/lib/stock";
import { numerosCartesAction } from "@/server/actions/photo.action";
import { LigneArticle } from "./ligne-article";

const prixValide = (prix: number) => Number.isFinite(prix) && prix > 0;

// Numéros écrits sur les cartes (clé de la ligne -> numéro), ou null tant qu'ils ne sont pas lus.
function useNumeros(lignes: LigneStock[]): Record<string, NumeroCarte | null> | null {
  const [numeros, setNumeros] = useState<Record<string, NumeroCarte | null> | null>(null);
  // Les articles ne changent pas tant que la fenêtre est ouverte.
  const [cartes] = useState(() =>
    lignes.flatMap((l) =>
      l.type_libelle === "Carte" && l.id_serie
        ? [
            {
              cle: l.cle,
              id_serie: l.id_serie,
              langue: l.langue,
              nom_libre: l.nom_libre,
              image_catalogue: l.lots.find((lot) => lot.image_catalogue)?.image_catalogue ?? null,
            },
          ]
        : []
    )
  );
  useEffect(() => {
    let actif = true;
    const lire = async () => {
      // Numéros indisponibles : l'annonce garde les noms tels quels.
      const res = cartes.length > 0 ? await numerosCartesAction(cartes).catch(() => null) : null;
      if (actif) setNumeros(res?.ok ? Object.fromEntries(cartes.map((c, i) => [c.cle, res.data[i]])) : {});
    };
    void lire();
    return () => {
      actif = false;
    };
  }, [cartes]);
  return numeros;
}

// Annonce des articles choisis : un prix souhaité par article, puis le texte à copier.
export function Annonce({
  lignes,
  quantites,
  onQuantite,
  prix,
  onPrix,
}: {
  lignes: LigneStock[];
  quantites: (ligne: LigneStock) => number;
  onQuantite: (ligne: LigneStock, quantite: number) => void;
  prix: (ligne: LigneStock) => number;
  onPrix: (ligne: LigneStock, prix: number) => void;
}) {
  // Copie demandée alors qu'il manque des prix : ils sont signalés.
  const [verifie, setVerifie] = useState(false);
  const numeros = useNumeros(lignes);
  const articles = lignes.map((ligne) => {
    const quantite = quantites(ligne);
    const vendus = achatsVendus(ligne, quantite);
    const souhaite = prix(ligne);
    const benefice = prixValide(souhaite) ? arrondi(souhaite * quantite - coutAffiche(vendus)) : undefined;
    return { ligne, quantite, vendus, prix: souhaite, benefice };
  });
  const booster = articles.some((a) => a.vendus.some((v) => v.lot.booster !== null));
  const complet = articles.every((a) => prixValide(a.prix));
  const texte =
    complet && numeros
      ? texteAnnonce(articles.map(({ ligne, quantite, prix }) => ({ ligne, quantite, prix, numero: numeros[ligne.cle] })))
      : null;

  const copier = async () => {
    if (texte === null) {
      setVerifie(true);
      toast.error("Mets un prix souhaité à chaque article");
      return;
    }
    try {
      await navigator.clipboard.writeText(texte);
      toast.success("Annonce copiée");
    } catch {
      toast.error("Copie impossible : sélectionne le texte à la main");
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Créer une annonce</DialogTitle>
        <DialogDescription>Tes prix d&apos;achat et tes bénéfices ne sont que pour toi&nbsp;: ils ne sont pas dans l&apos;annonce.</DialogDescription>
      </DialogHeader>
      <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4">
        <ul className="flex flex-col divide-y divide-border">
          {articles.map((a, i) => (
            <LigneArticle
              key={a.ligne.cle}
              id={`souhaite-${i}`}
              ligne={a.ligne}
              vendus={a.vendus}
              quantite={a.quantite}
              onQuantite={(q) => onQuantite(a.ligne, q)}
              libellePrix="Souhaité"
              prix={a.prix}
              onPrix={(p) => onPrix(a.ligne, p)}
              benefice={a.benefice}
              erreur={verifie && !prixValide(a.prix) ? "Indique un prix souhaité" : undefined}
            />
          ))}
        </ul>
        {booster && (
          <p className="text-xs text-muted-foreground">
            Cartes de booster : dans ton dashboard, leur prix calculé n&apos;est pas retiré, car tes boosters y sont déjà en dépense.
          </p>
        )}
        {texte !== null && (
          <section aria-labelledby="apercu-annonce" className="flex flex-col gap-2 pb-1">
            <h3 id="apercu-annonce" className="font-medium">
              Ton annonce
            </h3>
            <p className="rounded-lg border border-border bg-background/50 p-3 text-sm break-words whitespace-pre-wrap select-text">{texte}</p>
          </section>
        )}
      </div>
      <DialogFooter className="flex-row">
        <Button type="button" size="lg" className="h-11 flex-1 md:h-9" disabled={numeros === null} onClick={copier}>
          <CopyIcon />
          Copier le texte
        </Button>
      </DialogFooter>
    </>
  );
}
