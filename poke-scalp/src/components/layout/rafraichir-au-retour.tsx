"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

// Une app posée sur l'écran d'accueil reste ouverte des heures : au retour après une minute d'absence, on relit les
// données (une opération a pu être ajoutée depuis un autre appareil).
const ABSENCE_MS = 60_000;

export function RafraichirAuRetour() {
  const router = useRouter();
  const pathname = usePathname();
  // Jamais pendant une saisie : prendre une photo fait aussi quitter la page.
  const saisie = pathname === "/operations/nouvelle" || pathname.endsWith("/modifier");

  useEffect(() => {
    if (saisie) return;
    let parti: number | null = null;
    const changer = () => {
      if (document.visibilityState === "hidden") {
        parti = Date.now();
      } else if (parti !== null) {
        if (Date.now() - parti >= ABSENCE_MS) router.refresh();
        parti = null;
      }
    };
    document.addEventListener("visibilitychange", changer);
    return () => document.removeEventListener("visibilitychange", changer);
  }, [router, saisie]);

  return null;
}
