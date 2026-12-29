"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageIcon, ScanLineIcon, TimerIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatAttente, useAttenteScan } from "@/hooks/use-attente-scan";
import { usePhotoCatalogue } from "@/hooks/use-photo-catalogue";
import { LANGUE_LABEL } from "@/lib/langue";
import { photographier } from "@/lib/photo-scan";
import type { CarteScannee, ResultatScan } from "@/lib/scan";
import { scannerCarteAction } from "@/server/actions/scan.action";
import { Cadre } from "./cadre";
import { Alertes, Compteur, useScan } from "./use-scan";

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

type Etat = { vue: "cadre" } | { vue: "resultat"; resultat: ResultatScan; photo: Blob };

function Scan({ onCarte }: { onCarte: OnCarte }) {
  const [etat, setEtat] = useState<Etat>({ vue: "cadre" });
  const { analyser, lecture, erreur, attente, bloque, compteur, champFichier, choisirPhoto } = useScan(scannerCarteAction, (resultat, photo) =>
    setEtat({ vue: "resultat", resultat, photo })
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
              ? "Touche la bonne carte."
              : lue
                ? `« ${lue} » : carte introuvable. Reprends la photo, ou ajoute-la à la main.`
                : "Numéro illisible. Reprends la photo bien à plat, sans reflet."}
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
          Recommencer
        </Button>
        <Compteur>{compteur}</Compteur>
      </>
    );
  }

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle>Scanner une carte</DialogTitle>
        <DialogDescription>Carte dans le cadre, numéro du bas bien net.</DialogDescription>
      </DialogHeader>
      <Cadre lecture={lecture} bloque={bloque} onPhoto={(video) => analyser(() => photographier(video))} className="max-w-[min(18rem,calc((100dvh-20rem)*0.716))]" />
      <Alertes attente={attente} erreur={erreur} />
      {champFichier}
      <Button type="button" variant="ghost" onClick={choisirPhoto} disabled={lecture || bloque}>
        <ImageIcon />
        Choisir une photo
      </Button>
      <Compteur>{compteur}</Compteur>
      <p className="text-center text-xs text-muted-foreground">
        Photo lue par une IA (Groq ou Cloudflare), puis gardée sur l&apos;article.
      </p>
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
