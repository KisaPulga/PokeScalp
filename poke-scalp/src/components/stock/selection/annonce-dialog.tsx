"use client";

import { useState } from "react";
import { CopyIcon, FileTextIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { achatsVendus, texteAnnonce } from "@/lib/selection";
import type { LigneStock } from "@/lib/stock";
import { LigneArticle } from "./ligne-article";

const prixValide = (prix: number) => Number.isFinite(prix) && prix > 0;

// Annonce des articles choisis : un prix souhaité par article, puis le texte à copier ou à garder en fichier.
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
  const complet = lignes.every((l) => prixValide(prix(l)));
  const texte = complet
    ? texteAnnonce(lignes.map((ligne) => ({ ligne, quantite: quantites(ligne), prix: prix(ligne) })))
    : null;

  const exiger = () => {
    if (texte === null) {
      setVerifie(true);
      toast.error("Mets un prix souhaité à chaque article");
    }
    return texte;
  };
  const copier = async () => {
    const annonce = exiger();
    if (annonce === null) return;
    try {
      await navigator.clipboard.writeText(annonce);
      toast.success("Annonce copiée");
    } catch {
      toast.error("Copie impossible : sélectionne le texte à la main");
    }
  };
  const enregistrer = async () => {
    const annonce = exiger();
    if (annonce === null) return;
    const fichier = new File([annonce], "annonce.txt", { type: "text/plain" });
    // Téléphone : la feuille de partage permet d'enregistrer le fichier ou de l'envoyer directement.
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [fichier] })) {
      // Partage annulé : rien à signaler.
      await navigator.share({ files: [fichier] }).catch(() => {});
      return;
    }
    const url = URL.createObjectURL(fichier);
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = fichier.name;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
        <Button type="button" variant="outline" size="lg" className="h-11 flex-1 md:h-9" onClick={enregistrer}>
          <FileTextIcon />
          Fichier
        </Button>
        <Button type="button" size="lg" className="h-11 flex-1 md:h-9" onClick={copier}>
          <CopyIcon />
          Copier le texte
        </Button>
      </DialogFooter>
    </>
  );
}
