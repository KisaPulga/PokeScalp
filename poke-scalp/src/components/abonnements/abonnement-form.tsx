"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { NumberField } from "@/components/forms/number-field";
import { TextField } from "@/components/forms/text-field";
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
import { useActionForm } from "@/hooks/use-action-form";
import { type Abonnement, nbPaiements } from "@/lib/abonnement";
import { type AbonnementValues, abonnementSchema } from "@/schemas/abonnement.schema";
import { enregistrerAbonnementAction, supprimerAbonnementAction } from "@/server/actions/abonnement.action";

// abonnement null : ajout.
export function AbonnementForm({
  abonnement,
  aujourdhui,
  onFini,
}: {
  abonnement: Abonnement | null;
  aujourdhui: string;
  onFini: () => void;
}) {
  const form = useForm<AbonnementValues>({
    resolver: zodResolver(abonnementSchema),
    defaultValues: {
      nom: abonnement?.nom ?? "",
      prix_mois: abonnement?.prix_mois ?? NaN,
      date_debut: abonnement?.date_debut ?? aujourdhui,
      date_fin: abonnement?.date_fin ?? "",
    },
  });
  const { onSubmit, pending, formError } = useActionForm(
    form,
    (values) => enregistrerAbonnementAction(abonnement?.id_abonnement ?? null, values),
    () => {
      toast.success(abonnement ? "Abonnement modifié" : "Abonnement ajouté");
      onFini();
    }
  );
  const prix = useWatch({ control: form.control, name: "prix_mois" });
  // Un seul prix par abonnement : le changer recompte aussi les mois déjà payés.
  const prixChange =
    abonnement !== null && Number.isFinite(prix) && prix !== abonnement.prix_mois && nbPaiements(abonnement, "", aujourdhui) > 0;

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={onSubmit}>
      {formError && <FormAlert>{formError}</FormAlert>}
      <TextField control={form.control} name="nom" label="Nom" placeholder="Ex. Discord d'achats" maxLength={60} />
      <NumberField
        control={form.control}
        name="prix_mois"
        label="Prix par mois"
        decimal
        suffix="€"
        placeholder="0,00"
        description={
          prixChange
            ? "Change aussi les mois déjà payés. Si le prix vient d'augmenter, mets plutôt une date de fin et ajoute un nouvel abonnement."
            : undefined
        }
      />
      <div className="grid grid-cols-2 gap-4">
        <TextField control={form.control} name="date_debut" label="Premier paiement" type="date" />
        <TextField control={form.control} name="date_fin" label="Fin (si arrêté)" type="date" />
      </div>
      <div className="flex gap-2">
        {abonnement && <Supprimer abonnement={abonnement} onFini={onFini} />}
        <Button type="submit" size="lg" className="h-11 flex-1 md:h-10" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" />}
          {abonnement ? "Enregistrer" : "Ajouter"}
        </Button>
      </div>
    </form>
  );
}

function Supprimer({ abonnement, onFini }: { abonnement: Abonnement; onFini: () => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [pending, startTransition] = useTransition();
  const supprimer = () =>
    startTransition(async () => {
      const result = await supprimerAbonnementAction(abonnement.id_abonnement);
      setOuvert(false);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Abonnement supprimé");
      onFini();
    });

  return (
    <AlertDialog open={ouvert} onOpenChange={setOuvert}>
      <AlertDialogTrigger render={<Button type="button" variant="destructive" size="lg" className="h-11 md:h-10" />}>
        <Trash2Icon />
        Supprimer
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer « {abonnement.nom} » ?</AlertDialogTitle>
          <AlertDialogDescription>
            Les mois déjà payés ne seront plus comptés. Si tu l&apos;as seulement arrêté, mets plutôt une date de fin.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Annuler</AlertDialogCancel>
          <Button type="button" variant="destructive" onClick={supprimer} disabled={pending}>
            {pending && <Loader2Icon className="animate-spin" />}
            Supprimer
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
