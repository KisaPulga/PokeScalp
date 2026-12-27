"use client";

import { type ChangeEvent, type ReactNode, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { compresserPhoto, lireEnUrl } from "@/lib/compresser-photo";

export type PhotoPerso = {
  // Une photo de l'utilisateur est choisie (nouvelle ou déjà enregistrée).
  presente: boolean;
  apercu: string | null;
  // Nouvelle photo compressée, à joindre à l'enregistrement.
  nouvelle: Blob | null;
  preparation: boolean;
  retirer: () => void;
  // Photo déjà prise ailleurs (scan de la carte).
  utiliser: (photo: Blob) => void;
  choisirFichier: () => void;
  input: ReactNode;
};

// Photo prise par l'utilisateur : compressée et gardée dans le navigateur. Elle n'est envoyée qu'avec l'opération, à
// l'enregistrement : une saisie abandonnée ne laisse aucun fichier dans le stockage.
// chemin : photo déjà enregistrée avec l'opération (modification) ; urlInitiale : son lien d'affichage.
export function usePhotoPerso(
  chemin: string | null,
  retirerChemin: () => void,
  urlInitiale: string | null
): PhotoPerso {
  const [nouvelle, setNouvelle] = useState<{ photo: Blob; url: string } | null>(null);
  const [preparation, startPreparation] = useTransition();
  const fichierRef = useRef<HTMLInputElement>(null);

  const utiliser = (fichier: Blob) =>
    startPreparation(async () => {
      try {
        const photo = await compresserPhoto(fichier);
        const url = await lireEnUrl(photo);
        setNouvelle({ photo, url });
        retirerChemin();
      } catch {
        toast.error("Cette photo ne peut pas être lue. Essaie avec une autre (JPEG ou PNG).");
      }
    });

  const choisir = (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (fichier) utiliser(fichier);
  };

  return {
    presente: nouvelle !== null || chemin !== null,
    apercu: nouvelle?.url ?? (chemin ? urlInitiale : null),
    nouvelle: nouvelle?.photo ?? null,
    preparation,
    retirer: () => {
      setNouvelle(null);
      retirerChemin();
    },
    utiliser,
    choisirFichier: () => fichierRef.current?.click(),
    // Sur téléphone : appareil photo ou galerie, au choix.
    input: <input ref={fichierRef} type="file" accept="image/*" hidden onChange={choisir} />,
  };
}
