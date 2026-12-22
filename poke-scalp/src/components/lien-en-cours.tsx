"use client";

import { useLinkStatus } from "next/link";

// À placer dans un <Link> : marque le lien dès le clic, tant que la page n'est pas affichée. Le lien se stylise
// avec « has-data-en-cours: » : l'onglet touché s'allume tout de suite, même si le réseau est lent.
export function LienEnCours() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden data-en-cours="" /> : null;
}
