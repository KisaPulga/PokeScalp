"use client";

import { cn } from "@/lib/utils";

// Boutons à bascule (plusieurs choix possibles), ex. types d'article affichés.
// Toujours sur une seule ligne : défilement horizontal si l'écran est trop étroit.
export function ToggleChips({
  label,
  options,
  actifs,
  indisponibles = () => false,
  onToggle,
}: {
  label: string;
  options: string[];
  actifs: (option: string) => boolean;
  // Options sans aucun résultat : éteintes et non cliquables.
  indisponibles?: (option: string) => boolean;
  onToggle: (option: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar -mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 py-0.5">
      {options.map((option) => {
        const indisponible = indisponibles(option);
        const actif = !indisponible && actifs(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={actif}
            disabled={indisponible}
            onClick={() => onToggle(option)}
            className={cn(
              "h-8 shrink-0 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
              actif
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
