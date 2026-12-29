"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Loader2Icon, ScanLineIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Aperçu de la caméra, au format d'une carte : ce qu'on voit dans le cadre est exactement ce qui est envoyé.
export function Cadre({
  lecture,
  bloque,
  onPhoto,
  bouton = "Prendre la photo",
  className,
  children,
}: {
  lecture: boolean;
  bloque: boolean;
  onPhoto: (video: HTMLVideoElement) => void;
  bouton?: string;
  // Largeur du cadre : elle dépend de ce que la fenêtre montre d'autre.
  className: string;
  // À côté du bouton.
  children?: ReactNode;
}) {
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
      <div className={cn("relative mx-auto aspect-[63/88] w-full overflow-hidden rounded-xl bg-muted ring-2 ring-primary", className)}>
        <video ref={videoRef} muted playsInline aria-label="Aperçu de la caméra" className="size-full object-cover" />
        {camera !== "prete" && !lecture && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {camera === "attente"
              ? "Autorise la caméra pour scanner."
              : "Pas de caméra. Autorise-la dans les réglages, ou choisis une photo."}
          </p>
        )}
        {lecture && (
          <p className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-sm font-medium text-white" role="status">
            <Loader2Icon className="size-8 animate-spin" />
            Lecture de la carte…
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="or"
          size="lg"
          className="h-12 flex-1"
          onClick={() => videoRef.current && onPhoto(videoRef.current)}
          disabled={camera !== "prete" || lecture || bloque}
        >
          <ScanLineIcon />
          {bouton}
        </Button>
        {children}
      </div>
    </>
  );
}
