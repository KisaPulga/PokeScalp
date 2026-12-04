"use client";

import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Boutons à bascule (plusieurs choix possibles), ex. types d'article affichés.
export function ToggleChips({
  label,
  options,
  actifs,
  onToggle,
}: {
  label: string;
  options: string[];
  actifs: (option: string) => boolean;
  onToggle: (option: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const actif = actifs(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={actif}
            onClick={() => onToggle(option)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8",
              actif
                ? "border-primary/50 bg-primary/15 text-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {actif && <CheckIcon className="size-3.5 text-primary" />}
            {option}
          </button>
        );
      })}
    </div>
  );
}
