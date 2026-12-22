"use client";

import { useState, useTransition } from "react";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { annoncerRetour, pagePrecedente } from "@/lib/parcours";
import { cheminRetour } from "@/lib/url";
import { avecRedirection } from "@/lib/redirection";
import { deleteOperationAction } from "@/server/actions/operation.action";

// retour : page où aller après la suppression (celle d'où l'on vient : stock, extension...), sinon l'historique.
// onDeleted : on reste sur la page (ex. fenêtre du stock), qui se met à jour seule.
export function DeleteOperationButton({
  id,
  description,
  retour = null,
  onDeleted,
}: {
  id: string;
  description: string;
  retour?: string | null;
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const supprimer = () =>
    startTransition(async () => {
      const confirmer = () => toast.success("Opération supprimée");
      // Page d'où l'on vient, avec ses filtres.
      const suivante = cheminRetour(pagePrecedente()) ?? retour ?? "/historique";
      if (!onDeleted) annoncerRetour(suivante);
      // Sans onDeleted, l'action ouvre elle-même la page suivante.
      const result = await avecRedirection(deleteOperationAction(id, onDeleted ? null : suivante), confirmer);
      if (!result.ok) {
        annoncerRetour(null);
        toast.error(result.error);
        setOpen(false);
        return;
      }
      confirmer();
      setOpen(false);
      onDeleted?.();
    });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant="destructive" size="lg" className="h-11 md:h-9" />}>
        <Trash2Icon />
        Supprimer
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer cette opération ?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Annuler</AlertDialogCancel>
          <Button variant="destructive" onClick={supprimer} disabled={pending}>
            {pending && <Loader2Icon className="animate-spin" />}
            Supprimer
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
