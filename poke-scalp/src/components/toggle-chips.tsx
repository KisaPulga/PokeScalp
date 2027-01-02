"use client";

import { cn } from "@/lib/utils";

// Boutons à bascule (plusieurs choix possibles), ex. types d'article affichés.
// Noms : une seule ligne, défilement horizontal si l'écran est trop étroit.
// Symboles : serrés pour être tous visibles sans défiler (à la ligne si l'extension en a vraiment beaucoup).
export function ToggleChips({
  label,
  options,
  actifs,
  indisponibles = () => false,
  symbole,
  onToggle,
}: {
  label: string;
  options: string[];
  actifs: (option: string) => boolean;
  // Options sans aucun résultat : éteintes et non cliquables.
  indisponibles?: (option: string) => boolean;
  // Dessin affiché à la place du nom, qui reste lu et montré au survol.
  symbole?: (option: string) => React.ReactNode;
  onToggle: (option: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className={symbole ? "flex flex-wrap gap-1 sm:gap-1.5" : "no-scrollbar -mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 py-0.5"}>
      {options.map((option) => {
        const indisponible = indisponibles(option);
        const actif = !indisponible && actifs(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={actif}
            aria-label={symbole && option}
            title={symbole && option}
            disabled={indisponible}
            onClick={() => onToggle(option)}
            className={cn(
              "flex h-8 shrink-0 items-center justify-center rounded-full border text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
              symbole
                ? // before : la zone d'appui va jusqu'au bouton voisin, et un peu au-dessus et au-dessous. Aucun appui perdu entre deux.
                  "relative h-9 max-w-20 grow px-0.5 select-none before:absolute before:-inset-x-[3px] before:-inset-y-[7px] sm:grow-0 sm:px-3 sm:before:-inset-x-1"
                : "px-3",
              actif
                ? // Un symbole garde ses couleurs : fond à peine doré, sinon une étoile jaune s'y perdrait.
                  symbole
                  ? "border-primary bg-primary/25 text-foreground ring-1 ring-primary"
                  : "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {symbole ? symbole(option) : option}
          </button>
        );
      })}
    </div>
  );
}
