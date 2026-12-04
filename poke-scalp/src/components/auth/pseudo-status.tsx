"use client";

import { useEffect, useState } from "react";
import { CheckIcon, Loader2Icon, XIcon } from "lucide-react";
import { pseudoSchema } from "@/schemas/auth.schema";
import { checkPseudoAction } from "@/server/actions/auth.action";

type PseudoState = "idle" | "checking" | "available" | "taken";

// Indique pendant la saisie si le pseudo est libre (vérifié 400 ms après la dernière frappe).
// `actuel` : pseudo actuel de l'utilisateur (modification depuis le profil).
export function PseudoStatus({ pseudo, actuel }: { pseudo: string; actuel?: string }) {
  const [state, setState] = useState<{ pseudo: string; status: PseudoState }>({ pseudo: "", status: "idle" });
  const inchange = actuel !== undefined && pseudo.trim().toLowerCase() === actuel.toLowerCase();

  useEffect(() => {
    if (inchange || !pseudoSchema.safeParse(pseudo).success) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setState({ pseudo, status: "checking" });
      const available = await checkPseudoAction(pseudo);
      if (!cancelled && available !== null) setState({ pseudo, status: available ? "available" : "taken" });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pseudo, inchange]);

  // Résultat d'un ancien pseudo : on affiche l'aide par défaut.
  const status = !inchange && state.pseudo === pseudo ? state.status : "idle";

  if (status === "checking")
    return (
      <span className="inline-flex items-center gap-1">
        <Loader2Icon className="size-3 animate-spin" /> Vérification…
      </span>
    );
  if (status === "available")
    return (
      <span className="inline-flex items-center gap-1 text-success">
        <CheckIcon className="size-3" /> Pseudo disponible
      </span>
    );
  if (status === "taken")
    return (
      <span className="inline-flex items-center gap-1 text-destructive">
        <XIcon className="size-3" /> Pseudo déjà pris
      </span>
    );
  return "3 à 30 caractères : lettres, chiffres, _ et -.";
}
