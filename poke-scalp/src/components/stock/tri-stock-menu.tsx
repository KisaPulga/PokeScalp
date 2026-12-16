"use client";

import { useSyncExternalStore } from "react";
import { ArrowUpDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TRIS_STOCK, TRI_STOCK_DEFAUT, type TriStock, estTriStock } from "@/lib/stock";

// Le tri choisi est gardé sur l'appareil (navigateur) : le stock rouvre avec le même ordre.
const CLE = "pokescalp:tri-stock";
const abonnes = new Set<() => void>();

function lire(): TriStock {
  try {
    const valeur = window.localStorage.getItem(CLE);
    return estTriStock(valeur) ? valeur : TRI_STOCK_DEFAUT;
  } catch {
    return TRI_STOCK_DEFAUT;
  }
}

function sAbonner(rappel: () => void) {
  abonnes.add(rappel);
  window.addEventListener("storage", rappel);
  return () => {
    abonnes.delete(rappel);
    window.removeEventListener("storage", rappel);
  };
}

function enregistrer(tri: TriStock) {
  try {
    window.localStorage.setItem(CLE, tri);
  } catch {
    // Stockage indisponible (navigation privée) : le tri vaut seulement pour cette visite.
  }
  abonnes.forEach((rappel) => rappel());
}

export function useTriStock(): [TriStock, (tri: TriStock) => void] {
  const tri = useSyncExternalStore(sAbonner, lire, () => TRI_STOCK_DEFAUT);
  return [tri, enregistrer];
}

export function TriStockMenu({ tri, onChange }: { tri: TriStock; onChange: (tri: TriStock) => void }) {
  const actuel = TRIS_STOCK.find((t) => t.value === tri) ?? TRIS_STOCK[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" className="h-11 shrink-0 md:h-10" aria-label={`Trier : ${actuel.label}`} />}
      >
        <ArrowUpDownIcon />
        <span className="hidden sm:inline">{actuel.label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Trier le stock</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={tri} onValueChange={(v) => estTriStock(v) && onChange(v)}>
            {TRIS_STOCK.map((t) => (
              <DropdownMenuRadioItem key={t.value} value={t.value}>
                {t.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
