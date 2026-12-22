"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { consommerRetour, noter } from "@/lib/parcours";

// Note chaque page visitée, pour les boutons Retour (src/lib/parcours.ts).
export function SuiviParcours() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const url = query ? `${pathname}?${query}` : pathname;
  const premiere = useRef(true);
  const navigateur = useRef<string | null>(null);

  useEffect(() => {
    const precedentSuivant = () => {
      navigateur.current = window.location.pathname;
    };
    window.addEventListener("popstate", precedentSuivant);
    return () => window.removeEventListener("popstate", precedentSuivant);
  }, []);

  useEffect(() => {
    const parNavigateur = navigateur.current === pathname;
    navigateur.current = null;
    const chargement = premiere.current;
    premiere.current = false;
    noter(url, consommerRetour(url) ? "retour" : parNavigateur ? "navigateur" : chargement ? "chargement" : "lien");
  }, [url, pathname]);

  return null;
}
