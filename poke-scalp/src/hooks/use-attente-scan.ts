"use client";

import { useSyncExternalStore } from "react";

// Heure à laquelle le scan sera de nouveau disponible, gardée sur l'appareil : l'attente continue si on change de page.
const CLE = "pokescalp:scan-attente";

function secondesRestantes(): number {
  try {
    return Math.max(0, Math.ceil((Number(localStorage.getItem(CLE) ?? 0) - Date.now()) / 1000)) || 0;
  } catch {
    return 0;
  }
}

export function lancerAttenteScan(secondes: number) {
  try {
    localStorage.setItem(CLE, String(Date.now() + secondes * 1000));
  } catch {
    // Stockage bloqué : pas de minuteur, le serveur refusera si besoin.
  }
}

function chaqueSeconde(rappel: () => void) {
  const minuteur = setInterval(rappel, 1000);
  return () => clearInterval(minuteur);
}

export function useAttenteScan(): number {
  return useSyncExternalStore(chaqueSeconde, secondesRestantes, () => 0);
}

// 150 -> « 2:30 », 4000 -> « 1 h 07 ».
export function formatAttente(secondes: number): string {
  if (secondes >= 3600) {
    const minutes = Math.ceil(secondes / 60);
    return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
  }
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
}
