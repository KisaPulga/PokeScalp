"use client";

import { type ChangeEvent, type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { formatAttente, lancerAttenteScan, useAttenteScan } from "@/hooks/use-attente-scan";
import type { ActionResult } from "@/lib/action-result";
import { preparerFichier } from "@/lib/photo-scan";
import { PHOTO_SCAN, type ReponseScan, type ResultatScan } from "@/lib/scan";
import { scansRestantsAction } from "@/server/actions/scan.action";

// Envoi d'une photo à l'IA, commun à l'ajout d'une carte et au « Prix rapide » : attente, erreurs, scans restants.
export function useScan<C>(
  action: (donnees: FormData) => Promise<ActionResult<ReponseScan<C>>>,
  onResultat: (resultat: ResultatScan<C>, photo: Blob) => void
) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [restants, setRestants] = useState<number | null>(null);
  const [lecture, startLecture] = useTransition();
  const attente = useAttenteScan();
  const fichierRef = useRef<HTMLInputElement>(null);

  const relireRestants = () =>
    scansRestantsAction().then(
      (r) => r.ok && setRestants(r.data),
      () => undefined
    );
  useEffect(() => void relireRestants(), []);

  const analyser = (preparer: () => Promise<Blob>) =>
    startLecture(async () => {
      setErreur(null);
      let photo: Blob;
      try {
        photo = await preparer();
      } catch {
        setErreur("Cette photo ne peut pas être lue. Essaie avec une autre.");
        return;
      }
      const donnees = new FormData();
      donnees.append(PHOTO_SCAN, photo, "carte.jpg");
      try {
        const res = await action(donnees);
        if (res.ok) {
          if ("attente" in res.data) {
            lancerAttenteScan(res.data.attente);
          } else {
            setRestants(res.data.restants);
            onResultat(res.data, photo);
          }
          return;
        }
        setErreur(res.error);
      } catch {
        setErreur("Pas de réponse. Vérifie ta connexion et réessaie.");
      }
      await relireRestants();
    });

  const choisirFichier = (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (fichier) analyser(() => preparerFichier(fichier));
  };

  const s = restants !== null && restants > 1 ? "s" : "";
  return {
    analyser,
    lecture,
    erreur,
    attente,
    bloque: restants === 0 || attente > 0,
    compteur:
      restants === null
        ? null
        : restants === 0
          ? "Plus de scan aujourd'hui"
          : `${restants} scan${s} restant${s} aujourd'hui pour tous les utilisateurs`,
    // À placer dans la fenêtre pour que choisirPhoto() ouvre la galerie.
    champFichier: <input ref={fichierRef} type="file" accept="image/*" hidden onChange={choisirFichier} />,
    choisirPhoto: () => fichierRef.current?.click(),
  };
}

export function Compteur({ children }: { children: ReactNode }) {
  if (children === null) return null;
  return (
    <p className="text-center text-xs text-muted-foreground" aria-live="polite">
      {children}
    </p>
  );
}

export function Alertes({ attente, erreur }: { attente: number; erreur: string | null }) {
  return (
    <>
      {attente > 0 && (
        <p role="alert" className="text-center text-sm">
          Trop de scans. Réessaie dans <b className="tabular-nums">{formatAttente(attente)}</b>. Cette photo n&apos;est pas comptée.
        </p>
      )}
      {erreur && (
        <p role="alert" className="text-center text-sm text-destructive">
          {erreur}
        </p>
      )}
    </>
  );
}
