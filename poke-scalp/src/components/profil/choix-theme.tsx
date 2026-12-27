"use client";

import { useSyncExternalStore } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CLE_THEME, THEME_DEFAUT, THEMES, type Theme, estTheme } from "@/lib/theme";

const abonnes = new Set<() => void>();

// Le thème affiché est celui posé sur <html> (au chargement, par le script de la page).
function lire(): Theme {
  const theme = document.documentElement.dataset.theme;
  return estTheme(theme) ? theme : THEME_DEFAUT;
}

function afficher(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  const fond = THEMES.find((t) => t.value === theme)?.fond;
  if (fond) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", fond);
  abonnes.forEach((rappel) => rappel());
}

function sAbonner(rappel: () => void) {
  // Changé dans un autre onglet.
  const suivre = (e: StorageEvent) => {
    if (e.key === CLE_THEME) afficher(estTheme(e.newValue) ? e.newValue : THEME_DEFAUT);
  };
  abonnes.add(rappel);
  window.addEventListener("storage", suivre);
  return () => {
    abonnes.delete(rappel);
    window.removeEventListener("storage", suivre);
  };
}

function choisir(theme: Theme) {
  try {
    window.localStorage.setItem(CLE_THEME, theme);
  } catch {
    // Stockage indisponible (navigation privée) : la couleur vaut seulement pour cette visite.
  }
  afficher(theme);
}

// Couleur du fond de l'app, gardée sur l'appareil : elle s'applique tout de suite (Profil et page de bienvenue).
// labelledBy : id du titre qui présente le choix.
export function ChoixTheme({ labelledBy }: { labelledBy: string }) {
  const theme = useSyncExternalStore(sAbonner, lire, () => THEME_DEFAUT);
  return (
    <RadioGroup
      value={theme}
      onValueChange={(v) => estTheme(v) && choisir(v)}
      aria-labelledby={labelledBy}
      className="grid-cols-3 gap-2 sm:gap-3"
    >
      {THEMES.map((t) => (
        <label
          key={t.value}
          className="flex cursor-pointer flex-col gap-2 rounded-xl border border-border p-2 text-xs transition-colors hover:border-primary/40 has-data-checked:border-primary has-data-checked:bg-primary/8 sm:text-sm"
        >
          {/* data-theme : l'aperçu prend les couleurs de ce thème, quel que soit celui de la page. */}
          <span
            data-theme={t.value}
            aria-hidden
            className="flex h-16 flex-col justify-end gap-1.5 rounded-lg border border-border bg-background p-2"
          >
            <span className="h-1.5 w-1/2 rounded-full bg-primary" />
            <span className="h-6 rounded-md border border-input bg-muted" />
          </span>
          <span className="flex items-center gap-1.5">
            <RadioGroupItem value={t.value} />
            {t.label}
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}
