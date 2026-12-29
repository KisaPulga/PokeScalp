"use client";

import { type ReactNode, useTransition } from "react";
import { CheckIcon, Loader2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";
import type { Utilisateur } from "@/schemas/ami.schema";
import { accepterAmiAction, retirerAmiAction } from "@/server/actions/ami.action";

// Deux carrés, vert et rouge (mêmes teintes que « Supprimer ») : ensemble, ils font la largeur des autres boutons (w-24).
export function Repondre({ utilisateur: { id_user, pseudo } }: { utilisateur: Utilisateur }) {
  return (
    <span className="flex shrink-0 gap-2">
      <BoutonAction
        nom={`Accepter ${pseudo}`}
        className="w-11 bg-success/20 text-success hover:bg-success/30"
        action={() => accepterAmiAction(id_user)}
        succes={() => `${pseudo} et toi êtes amis`}
      >
        <CheckIcon className="size-5" />
      </BoutonAction>
      <BoutonAction
        nom={`Refuser ${pseudo}`}
        variant="destructive"
        className="w-11"
        action={() => retirerAmiAction(id_user)}
        succes={() => "Demande refusée"}
      >
        <XIcon className="size-5" />
      </BoutonAction>
    </span>
  );
}

export function BoutonAction<R>({
  variant = "default",
  className = "w-24",
  nom,
  action,
  succes,
  children,
}: {
  variant?: "default" | "or" | "outline" | "destructive";
  className?: string;
  // Pour un bouton sans texte.
  nom?: string;
  action: () => Promise<ActionResult<R>>;
  succes: (data: R) => string;
  children: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  const lancer = () =>
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(succes(result.data));
      else toast.error(result.error);
    });
  return (
    <Button variant={variant} className={cn("h-11 shrink-0", className)} aria-label={nom} onClick={lancer} disabled={pending}>
      {pending ? <Loader2Icon className="animate-spin" /> : children}
    </Button>
  );
}
