"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { adresse, annoncerPosition, noterPosition, positionNotee, retourEnCours } from "@/lib/position";

// La page arrive en plusieurs morceaux : on attend qu'elle soit assez longue, puis qu'elle ne bouge plus.
const ATTENTE_MAX_MS = 8_000;
const STABLE_MS = 500;
// Dès que la personne touche la page, c'est elle qui décide.
const GESTES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

// Note où on en est dans chaque page, et y revient (voir src/lib/position.ts).
export function PositionPage() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const premiere = useRef(true);
  const navigateur = useRef(false);
  const enCours = useRef(false);

  useEffect(() => {
    let image = 0;
    const noter = () => {
      image = 0;
      // Fenêtre ouverte : la page est bloquée, sa position n'est pas la bonne.
      if (enCours.current || document.documentElement.hasAttribute("data-base-ui-scroll-locked")) return;
      noterPosition(adresse(), Math.round(window.scrollY));
    };
    const defiler = () => {
      image ||= requestAnimationFrame(noter);
    };
    const precedentSuivant = () => {
      navigateur.current = true;
    };
    window.addEventListener("scroll", defiler, { passive: true });
    window.addEventListener("popstate", precedentSuivant);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener("scroll", defiler);
      window.removeEventListener("popstate", precedentSuivant);
    };
  }, []);

  useEffect(() => {
    const [entree] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const recharge = premiere.current && entree?.type !== "navigate";
    const revient = recharge || navigateur.current || retourEnCours();
    premiere.current = false;
    navigateur.current = false;
    if (!revient) return;
    const y = positionNotee(adresse());

    enCours.current = true;
    const debut = performance.now();
    let arrivee = 0;
    let image = 0;
    const finir = () => {
      cancelAnimationFrame(image);
      for (const geste of GESTES) window.removeEventListener(geste, finir);
      enCours.current = false;
      annoncerPosition(false);
    };
    const suivre = () => {
      const maintenant = performance.now();
      if (Math.abs(window.scrollY - y) > 1) {
        window.scrollTo(0, y);
        if (Math.abs(window.scrollY - y) > 1) arrivee = 0;
      }
      if (Math.abs(window.scrollY - y) <= 1) arrivee ||= maintenant;
      if ((arrivee && maintenant - arrivee > STABLE_MS) || maintenant - debut > ATTENTE_MAX_MS) return finir();
      image = requestAnimationFrame(suivre);
    };
    for (const geste of GESTES) window.addEventListener(geste, finir, { passive: true });
    suivre();
    return finir;
  }, [pathname, query]);

  return null;
}
