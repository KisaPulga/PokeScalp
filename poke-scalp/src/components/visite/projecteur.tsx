"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Cible = { etape: "menu" | "guide"; x: number; y: number; l: number; h: number };

const MARGE = 6;
const LARGEUR_BULLE = 288;
const HAUTEUR_BULLE = 130;
const TOUCHES_BLOQUEES = ["Tab", "Escape", "Enter", " ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"];

// L'élément à toucher : le lien du guide s'il est visible (menu de gauche sur ordinateur, menu burger ouvert sur
// téléphone), sinon le bouton du menu burger.
function trouver(): HTMLElement | null {
  const visible = (nom: string) =>
    [...document.querySelectorAll<HTMLElement>(`[data-visite="${nom}"]`)].find((e) => e.getClientRects().length > 0);
  return visible("guide") ?? visible("menu") ?? null;
}

// Assombrit la page sauf l'élément à toucher, entouré de jaune. Rien d'autre n'est utilisable.
export function Projecteur() {
  const [cible, setCible] = useState<Cible | null>(null);
  // Le guide a été touché : tout reste sombre jusqu'à l'arrivée de la page.
  const [parti, setParti] = useState(false);
  const element = useRef<HTMLElement | null>(null);

  // Suit l'élément à chaque image : il bouge quand le menu s'ouvre ou que la fenêtre change de taille.
  useEffect(() => {
    let image = 0;
    const suivre = () => {
      const e = trouver();
      if (e && e !== element.current) e.scrollIntoView({ block: "center" });
      element.current = e;
      const r = e?.getBoundingClientRect();
      const suivante: Cible | null = r
        ? { etape: e!.dataset.visite as Cible["etape"], x: r.x - MARGE, y: r.y - MARGE, l: r.width + 2 * MARGE, h: r.height + 2 * MARGE }
        : null;
      setCible((c) =>
        c && suivante && c.etape === suivante.etape && c.x === suivante.x && c.y === suivante.y && c.l === suivante.l && c.h === suivante.h
          ? c
          : suivante
      );
      image = requestAnimationFrame(suivre);
    };
    suivre();
    return () => cancelAnimationFrame(image);
  }, []);

  // Bloque tout ce qui ne vise pas l'élément, avant que la page ne le reçoive (sinon toucher à côté ferme le menu).
  useEffect(() => {
    const dedans = (e: Event) => e.target instanceof Node && Boolean(element.current?.contains(e.target));
    const bloquer = (e: Event) => {
      // Élément introuvable : on ne bloque rien, pour ne jamais coincer personne.
      if (!element.current) return;
      e.stopImmediatePropagation();
      if (e.cancelable) e.preventDefault();
    };
    const appui = (e: Event) => {
      if (!dedans(e)) bloquer(e);
      else if (e.type === "click" && element.current?.dataset.visite === "guide") setParti(true);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !TOUCHES_BLOQUEES.includes(e.key)) return;
      if ((e.key === "Enter" || e.key === " ") && dedans(e)) return;
      bloquer(e);
      if (e.key === "Tab") element.current?.focus();
    };
    const appuis = ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "click"];
    const defilements = ["wheel", "touchmove"];
    const options = { capture: true, passive: false };
    appuis.forEach((n) => window.addEventListener(n, appui, options));
    defilements.forEach((n) => window.addEventListener(n, bloquer, options));
    window.addEventListener("keydown", touche, options);
    return () => {
      appuis.forEach((n) => window.removeEventListener(n, appui, options));
      defilements.forEach((n) => window.removeEventListener(n, bloquer, options));
      window.removeEventListener("keydown", touche, options);
    };
  }, []);

  if (!cible) return null;
  const { x, y, l, h, etape } = cible;

  // La bulle va à droite de l'élément s'il y a la place, sinon dessous, sinon dessus.
  const largeur = Math.min(LARGEUR_BULLE, window.innerWidth - 24);
  const aDroite = x + l + 16 + largeur + 12 <= window.innerWidth;
  const dessous = y + h + 12 + HAUTEUR_BULLE <= window.innerHeight;
  const gauche = Math.min(Math.max(12, x), window.innerWidth - largeur - 12);
  const place = aDroite
    ? { left: x + l + 16, top: Math.max(12, Math.min(y, window.innerHeight - HAUTEUR_BULLE - 12)) }
    : dessous
      ? { left: gauche, top: y + h + 12 }
      : { left: gauche, bottom: window.innerHeight - y + 12 };

  return createPortal(
    <>
      {/* Le voile est percé à l'endroit de l'élément. */}
      <div
        aria-hidden
        className="fixed inset-0 z-[60] bg-black/75"
        style={
          parti
            ? undefined
            : { clipPath: `path(evenodd, "M0 0H${window.innerWidth}V${window.innerHeight}H0ZM${x} ${y}h${l}v${h}h${-l}Z")` }
        }
      />
      {!parti && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[61] rounded-xl ring-3 shadow-[0_0_28px_2px_--alpha(var(--color-primary)/60%)] ring-primary"
          style={{ left: x, top: y, width: l, height: h }}
        />
      )}
      {/* aria-live : lue par les lecteurs d'écran, et laissée accessible quand le menu est ouvert. */}
      <div aria-live="polite" className={parti ? "hidden" : "fixed z-[61]"} style={{ ...place, width: largeur }}>
        <div className="rounded-xl border border-primary/40 bg-popover p-4 text-popover-foreground shadow-lg">
          <p className="font-semibold">Tout est expliqué dans le guide</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {etape === "guide" ? (
              <>
                Touche <span className="font-medium text-primary">Guide débutant</span> pour commencer.
              </>
            ) : (
              "Touche le menu en haut à droite pour l'ouvrir."
            )}
          </p>
        </div>
      </div>
    </>,
    document.body
  );
}
