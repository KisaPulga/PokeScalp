"use client";

import { useEffect, useState } from "react";
import { CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { type NumeroCarte, achatsVendus, texteAnnonce } from "@/lib/selection";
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
  const complet = lignes.every((l) => prixValide(prix(l)));
  const texte =
    complet && numeros
      ? texteAnnonce(lignes.map((ligne) => ({ ligne, quantite: quantites(ligne), prix: prix(ligne), numero: numeros[ligne.cle] })))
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
        <DialogDescription>Tes prix d&apos;achat ne sont que pour toi : ils ne sont pas dans l&apos;annonce.</DialogDescription>
      </DialogHeader>
      <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4">
        <ul className="flex flex-col divide-y divide-border">
          {lignes.map((ligne, i) => (
            <LigneArticle
              key={ligne.cle}
              id={`souhaite-${i}`}
              ligne={ligne}
              vendus={achatsVendus(ligne, quantites(ligne))}
              quantite={quantites(ligne)}
              onQuantite={(q) => onQuantite(ligne, q)}
              libellePrix="Souhaité"
              prix={prix(ligne)}
              onPrix={(p) => onPrix(ligne, p)}
              erreur={verifie && !prixValide(prix(ligne)) ? "Indique un prix souhaité" : undefined}
            />
          ))}
        </ul>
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
