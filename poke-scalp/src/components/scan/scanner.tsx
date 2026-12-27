"use client";

import { type ChangeEvent, useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { ImageIcon, Loader2Icon, ScanLineIcon, TimerIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatAttente, lancerAttenteScan, useAttenteScan } from "@/hooks/use-attente-scan";
import { usePhotoCatalogue } from "@/hooks/use-photo-catalogue";
import { LANGUE_LABEL } from "@/lib/langue";
import { photographier, preparerFichier } from "@/lib/photo-scan";
import { type CarteScannee, PHOTO_SCAN, type ResultatScan } from "@/lib/scan";
import { scannerCarteAction, scansRestantsAction } from "@/server/actions/scan.action";

// photo : la photo scannée ; url : celle du catalogue.
type OnCarte = (carte: CarteScannee, url: string, photo: Blob) => void;

// Scanner une carte : on la cadre, l'IA lit son numéro, et on touche la bonne carte parmi celles trouvées.
// Rien n'est ajouté sans ce choix.
export function Scanner({ onCarte }: { onCarte: OnCarte }) {
  const [ouvert, setOuvert] = useState(false);
  // Les IA sont débordées : le bouton attend, plutôt que de laisser prendre une photo pour rien.
  const attente = useAttenteScan();
  return (
    <>
      <Button type="button" variant="or" size="lg" className="h-12 w-full" onClick={() => setOuvert(true)} disabled={attente > 0}>
        {attente > 0 ? <TimerIcon /> : <ScanLineIcon />}
        {attente > 0 ? `Scan disponible dans ${formatAttente(attente)}` : "Scanner la carte"}
      </Button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent
          voile="bg-black/75 supports-backdrop-filter:backdrop-blur-none"
          className="max-h-[calc(100dvh-1rem)] overflow-y-auto sm:max-w-sm"
        >
          {/* Monté seulement quand la fenêtre est ouverte : la caméra s'éteint à la fermeture. */}
          <Scan
            onCarte={(carte, url, photo) => {
              onCarte(carte, url, photo);
              setOuvert(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

type Etat = { vue: "cadre"; erreur?: string } | { vue: "resultat"; resultat: ResultatScan; photo: Blob };

function Scan({ onCarte }: { onCarte: OnCarte }) {
  const [etat, setEtat] = useState<Etat>({ vue: "cadre" });
  const attente = useAttenteScan();
  const [restants, setRestants] = useState<number | null>(null);
  const [lecture, startLecture] = useTransition();
  const fichierRef = useRef<HTMLInputElement>(null);

  const relireRestants = () =>
    scansRestantsAction().then(
      (r) => r.ok && setRestants(r.data),
      () => undefined
    );
  useEffect(() => void relireRestants(), []);

  const analyser = (preparer: () => Promise<Blob>) =>
    startLecture(async () => {
      let photo: Blob;
      try {
        photo = await preparer();
      } catch {
        setEtat({ vue: "cadre", erreur: "Cette photo ne peut pas être lue. Essaie avec une autre." });
        return;
      }
      const donnees = new FormData();
      donnees.append(PHOTO_SCAN, photo, "carte.jpg");
      try {
        const res = await scannerCarteAction(donnees);
        if (res.ok) {
          const reponse = res.data;
          if ("attente" in reponse) {
            lancerAttenteScan(reponse.attente);
            setEtat({ vue: "cadre" });
          } else {
            setRestants(reponse.restants);
            setEtat({ vue: "resultat", resultat: reponse, photo });
          }
          return;
        }
        setEtat({ vue: "cadre", erreur: res.error });
      } catch {
        setEtat({ vue: "cadre", erreur: "Pas de réponse. Vérifie ta connexion et réessaie." });
      }
      await relireRestants();
    });

  const choisirFichier = (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (fichier) analyser(() => preparerFichier(fichier));
  };

  const epuise = restants === 0;
  const bloque = epuise || attente > 0;
  const compteur =
    restants === null ? null : (
      <p className="text-center text-xs text-muted-foreground" aria-live="polite">
        {epuise ? "Plus de scan aujourd'hui" : `${restants} scan${restants > 1 ? "s" : ""} restant${restants > 1 ? "s" : ""} aujourd'hui`}
      </p>
    );

  if (etat.vue === "resultat") {
    const { photo, resultat } = etat;
    const { cartes, lue } = resultat;
    return (
      <>
        <DialogHeader className="pr-8">
          <DialogTitle>{cartes.length === 0 ? "Carte pas trouvée" : cartes.length === 1 ? "C'est cette carte ?" : "Laquelle est-ce ?"}</DialogTitle>
          <DialogDescription>
            {cartes.length > 0
              ? "Touche la carte pour remplir la fiche."
              : lue
                ? `J'ai lu « ${lue} », mais je ne trouve pas cette carte. Reprends la photo, ou ajoute-la à la main.`
                : "Je n'arrive pas à lire le numéro. Reprends la photo bien à plat, sans reflet."}
          </DialogDescription>
        </DialogHeader>
        {cartes.length > 0 && (
          <ul className={cartes.length === 1 ? "mx-auto w-52" : "grid grid-cols-2 gap-2"}>
            {cartes.map((carte) => (
              <Proposition key={`${carte.id_serie}|${carte.photo.id}`} carte={carte} onChoisir={(url) => onCarte(carte, url, photo)} />
            ))}
          </ul>
        )}
        <Button type="button" variant="outline" size="lg" className="h-11" onClick={() => setEtat({ vue: "cadre" })} disabled={bloque}>
          <ScanLineIcon />
          {cartes.length > 0 ? "Ce n'est pas ça, recommencer" : "Recommencer"}
        </Button>
        {compteur}
      </>
    );
  }

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle>Scanner une carte</DialogTitle>
        <DialogDescription>Remplis le cadre avec la carte, le numéro du bas bien net.</DialogDescription>
      </DialogHeader>
      <Cadre lecture={lecture} bloque={bloque} onPhoto={(video) => analyser(() => photographier(video))} />
      {attente > 0 && (
        <p role="alert" className="text-center text-sm">
          Trop de scans en ce moment. Tu pourras réessayer dans <b className="tabular-nums">{formatAttente(attente)}</b>. Cette photo
          n&apos;a pas été comptée.
        </p>
      )}
      {etat.erreur && (
        <p role="alert" className="text-center text-sm text-destructive">
          {etat.erreur}
        </p>
      )}
      <input ref={fichierRef} type="file" accept="image/*" hidden onChange={choisirFichier} />
      <Button type="button" variant="ghost" onClick={() => fichierRef.current?.click()} disabled={lecture || bloque}>
        <ImageIcon />
        Choisir une photo
      </Button>
      {compteur}
      <p className="text-center text-xs text-muted-foreground">
        La photo est lue par une IA (Groq ou Cloudflare), puis devient la photo de l&apos;article.
      </p>
    </>
  );
}

// Aperçu de la caméra, au format d'une carte : ce qu'on voit dans le cadre est exactement ce qui est envoyé.
function Cadre({ lecture, bloque, onPhoto }: { lecture: boolean; bloque: boolean; onPhoto: (video: HTMLVideoElement) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<"attente" | "prete" | "absente">("attente");

  useEffect(() => {
    let flux: MediaStream | null = null;
    let ferme = false;
    const demarrer = async () => {
      try {
        const obtenu = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 2560 }, height: { ideal: 1440 } },
          audio: false,
        });
        // Fenêtre fermée pendant la demande d'autorisation : on éteint tout de suite.
        if (ferme || !videoRef.current) return obtenu.getTracks().forEach((t) => t.stop());
        flux = obtenu;
        videoRef.current.srcObject = obtenu;
        await videoRef.current.play();
        if (!ferme) setCamera("prete");
      } catch {
        if (!ferme) setCamera("absente");
      }
    };
    void demarrer();
    return () => {
      ferme = true;
      flux?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Pendant la lecture, l'image reste figée sur la photo prise.
  useEffect(() => {
    const video = videoRef.current;
    if (camera !== "prete" || !video) return;
    if (lecture) video.pause();
    else void video.play().catch(() => undefined);
  }, [lecture, camera]);

  return (
    <>
      <div className="relative mx-auto aspect-[63/88] w-full max-w-[min(18rem,calc((100dvh-20rem)*0.716))] overflow-hidden rounded-xl bg-muted ring-2 ring-primary">
        <video ref={videoRef} muted playsInline aria-label="Aperçu de la caméra" className="size-full object-cover" />
        {camera !== "prete" && !lecture && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {camera === "attente"
              ? "Autorise la caméra pour scanner."
              : "Pas de caméra disponible. Autorise-la dans les réglages, ou choisis une photo."}
          </p>
        )}
        {lecture && (
          <p className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-sm font-medium text-white" role="status">
            <Loader2Icon className="size-8 animate-spin" />
            Lecture de la carte…
          </p>
        )}
      </div>
      <Button
        type="button"
        variant="or"
        size="lg"
        className="h-12"
        onClick={() => videoRef.current && onPhoto(videoRef.current)}
        disabled={camera !== "prete" || lecture || bloque}
      >
        <ScanLineIcon />
        Prendre la photo
      </Button>
    </>
  );
}

function Proposition({ carte, onChoisir }: { carte: CarteScannee; onChoisir: (url: string) => void }) {
  const { url, onError } = usePhotoCatalogue(carte.photo);
  return (
    <li>
      <button
        type="button"
        onClick={() => onChoisir(url ?? carte.photo.url)}
        className="flex h-full w-full flex-col items-center gap-1.5 rounded-xl p-2 text-center ring-1 ring-border transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {url ? (
          <Image key={url} src={url} alt="" width={245} height={337} unoptimized onError={onError} className="h-auto w-full rounded-md" />
        ) : (
          <span className="flex aspect-[63/88] w-full items-center justify-center rounded-md bg-muted">
            <ImageIcon className="size-6 text-muted-foreground" aria-hidden />
          </span>
        )}
        <span className="font-medium">
          {carte.photo.nom} {carte.photo.numero}
        </span>
        <span className="text-xs text-muted-foreground">
          {carte.serie_nom} · {LANGUE_LABEL[carte.langue]}
        </span>
      </button>
    </li>
  );
}
