"use client";

import { useState, useTransition } from "react";
import { Loader2Icon, MinusIcon, PackageOpenIcon, PlusIcon, Undo2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { pluriel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ouvrirAchatAction } from "@/server/actions/operation.action";

type Sens = "ouvrir" | "remettre";

const TEXTE = {
  ouvrir: { bouton: "Ouvrir", titre: "Ouvrir", fait: "ouvert", Icone: PackageOpenIcon },
  remettre: { bouton: "Remettre en stock", titre: "Remettre en stock", fait: "remis en stock", Icone: Undo2Icon },
} as const;

// Ouvre des articles d'un achat précis (ou les remet en stock). Un seul article : action immédiate,
// annulable depuis la notification. Plusieurs : on choisit d'abord combien.
// nom : article concerné, pour les messages ; detail : précise l'achat (date, prix) dans la fenêtre.
export function OuvertureButton({
  idOperation,
  maximum,
  nom,
  detail,
  sens = "ouvrir",
  large = false,
  className,
}: {
  idOperation: string;
  maximum: number;
  nom: string;
  detail?: string;
  sens?: Sens;
  large?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [quantite, setQuantite] = useState(1);
  const [pending, startTransition] = useTransition();
  const { bouton, titre, Icone } = TEXTE[sens];

  const executer = (n: number, s: Sens, annulable: boolean) =>
    startTransition(async () => {
      const result = await ouvrirAchatAction({ id_operation: idOperation, quantite: s === "ouvrir" ? n : -n });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      const message = `${nom} : ${pluriel(n, "article")} ${TEXTE[s].fait}${n > 1 ? "s" : ""}`;
      toast.success(message, {
        action: annulable
          ? { label: "Annuler", onClick: () => executer(n, s === "ouvrir" ? "remettre" : "ouvrir", false) }
          : undefined,
      });
    });

  const cliquer = () => {
    if (maximum <= 1) {
      executer(1, sens, true);
      return;
    }
    setQuantite(1);
    setOpen(true);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size={large ? "lg" : "sm"}
        onClick={cliquer}
        disabled={pending || maximum < 1}
        className={cn(large && "h-11 md:h-9", className)}
      >
        {pending ? <Loader2Icon className="animate-spin" /> : <Icone />}
        {bouton}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {titre} : {nom}
            </DialogTitle>
            <DialogDescription>
              {detail ? `${detail} · ` : ""}
              {sens === "ouvrir" ? `${maximum} en stock` : `${maximum} ouverts`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center gap-3 py-2">
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              aria-label="Un de moins"
              onClick={() => setQuantite((q) => Math.max(1, q - 1))}
              disabled={quantite <= 1 || pending}
            >
              <MinusIcon />
            </Button>
            <output aria-live="polite" className="w-12 text-center text-2xl font-semibold tabular-nums">
              {quantite}
            </output>
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              aria-label="Un de plus"
              onClick={() => setQuantite((q) => Math.min(maximum, q + 1))}
              disabled={quantite >= maximum || pending}
            >
              <PlusIcon />
            </Button>
            <Button type="button" variant="ghost" onClick={() => setQuantite(maximum)} disabled={quantite === maximum || pending}>
              Tout ({maximum})
            </Button>
          </div>
          <DialogFooter>
            <Button type="button" size="lg" onClick={() => executer(quantite, sens, true)} disabled={pending}>
              {pending ? <Loader2Icon className="animate-spin" /> : <Icone />}
              {sens === "ouvrir" ? `Ouvrir ${pluriel(quantite, "article")}` : `Remettre ${pluriel(quantite, "article")}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
