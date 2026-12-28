"use client";

import { useState, useTransition } from "react";
import { CheckCheckIcon, Loader2Icon } from "lucide-react";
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
import { pluriel } from "@/lib/format";
import { completerSetAction } from "@/server/actions/operation.action";

// « J'ai tout le set » : ajoute d'un coup les cartes manquantes (identifiants du catalogue), après confirmation.
export function SetCompletButton({ idSerie, manquantes }: { idSerie: string; manquantes: string[] }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const nombre = pluriel(manquantes.length, "carte");

  const ajouter = () =>
    startTransition(async () => {
      const result = await completerSetAction({ id_serie: idSerie, cartes: manquantes });
      setOpen(false);
      if (result.ok) toast.success(`${pluriel(result.data, "carte")} dans ton set`);
      else toast.error(result.error);
    });

  if (manquantes.length === 0 && !open) return null;
  return (
    <AlertDialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <AlertDialogTrigger render={<Button variant="outline" size="lg" className="h-11 sm:self-start md:h-9" />}>
        <CheckCheckIcon />
        J&apos;ai tout le set
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Ajouter {nombre} à ton set ?</AlertDialogTitle>
          <AlertDialogDescription>
            Ce sont les cartes encore manquantes. Elles sont ajoutées comme tirées de boosters, seulement dans le set : ni
            dans ton stock Collection, ni dans tes dépenses. Celles que tu as déjà ne changent pas. Pour en retirer une ensuite, appuie
            sur son bouton « − ».
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Annuler</AlertDialogCancel>
          <Button onClick={ajouter} disabled={pending}>
            {pending && <Loader2Icon className="animate-spin" />}
            Ajouter
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
