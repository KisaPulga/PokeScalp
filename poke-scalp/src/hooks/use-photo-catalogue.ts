"use client";

import { useState } from "react";
import type { PhotoCatalogue } from "@/lib/photo";

// Photo d'une carte du catalogue : si l'image TCGdex ne se charge pas, on passe à la photo de secours
// (TCGplayer) ; sans secours, la photo est indisponible. `url` est celle réellement affichée,
// à enregistrer quand l'utilisateur choisit cette carte.
export function usePhotoCatalogue(photo: Pick<PhotoCatalogue, "url" | "secours">) {
  const [echecs, setEchecs] = useState<string[]>([]);
  const url = [photo.url, photo.secours].find((u): u is string => !!u && !echecs.includes(u)) ?? null;
  const onError = () => {
    if (url) setEchecs((e) => [...e, url]);
  };
  return { url, onError };
}
