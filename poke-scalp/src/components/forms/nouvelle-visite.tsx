"use client";

import { Fragment, type ReactNode } from "react";
import { useRouter } from "next/navigation";

// Next.js garde en mémoire les pages déjà visitées (React Activity) : un formulaire y retrouverait les valeurs
// de la visite précédente. Ici, chaque nouvelle visite (lien, bouton « + », router.push) repart des valeurs
// initiales ; seul le retour arrière du navigateur restaure la saisie en cours.
export function NouvelleVisite({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  return <Fragment key={bfcacheId}>{children}</Fragment>;
}
