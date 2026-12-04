"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormAlert } from "@/components/forms/form-alert";
import { SelectField } from "@/components/forms/select-field";
import { TextField } from "@/components/forms/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { createProduitAction } from "@/server/actions/operation.action";
import { produitSchema, type ProduitInput } from "@/schemas/operation.schema";
import type { Catalogue, ProduitOption } from "@/server/services/catalogue.service";

const SANS_SERIE = "aucune";

type FormValues = { nom: string; id_type_item: string; id_serie: string };

// Proposer un nouveau produit : il est créé "en attente" et utilisable tout de suite par son créateur.
export function ProduitDialog({
  open,
  onOpenChange,
  catalogue,
  defaultNom,
  defaultTypeItem,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalogue: Pick<Catalogue, "types" | "series">;
  defaultNom: string;
  defaultTypeItem: string;
  onCreated: (produit: ProduitOption) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouveau produit</DialogTitle>
          <DialogDescription>
            Il sera « en attente » : tu peux l&apos;utiliser tout de suite, un administrateur le validera ensuite.
          </DialogDescription>
        </DialogHeader>
        {/* Monté seulement à l'ouverture : le formulaire repart des valeurs par défaut à chaque fois. */}
        {open && (
          <ProduitForm
            catalogue={catalogue}
            defaultValues={{ nom: defaultNom, id_type_item: defaultTypeItem, id_serie: SANS_SERIE }}
            onCancel={() => onOpenChange(false)}
            onCreated={(produit) => {
              onCreated(produit);
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

// Côté formulaire, "sans série" est une option de la liste ; elle devient null à l'envoi.
const formSchema = produitSchema.extend({ id_serie: z.string() });

function toInput(values: FormValues): ProduitInput {
  return { ...values, id_serie: values.id_serie === SANS_SERIE ? null : values.id_serie };
}

function ProduitForm({
  catalogue,
  defaultValues,
  onCancel,
  onCreated,
}: {
  catalogue: Pick<Catalogue, "types" | "series">;
  defaultValues: FormValues;
  onCancel: () => void;
  onCreated: (produit: ProduitOption) => void;
}) {
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues });
  const { onSubmit, pending, formError } = useActionForm(
    form,
    (values) => createProduitAction(toInput(values)),
    onCreated
  );

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        // Le dialogue est affiché dans un portail : sans ça, l'envoi remonterait au formulaire d'opération.
        e.stopPropagation();
        void onSubmit(e);
      }}
    >
      {formError && <FormAlert>{formError}</FormAlert>}
      <TextField control={form.control} name="nom" label="Nom du produit" autoFocus maxLength={120} />
      <SelectField
        control={form.control}
        name="id_type_item"
        label="Type d'article"
        placeholder="Choisir"
        options={catalogue.types.map((t) => ({ value: t.id_type_item, label: t.libelle }))}
      />
      <SelectField
        control={form.control}
        name="id_serie"
        label="Série (facultatif)"
        options={[
          { value: SANS_SERIE, label: "Aucune série" },
          ...catalogue.series.map((s) => ({ value: s.id_serie, label: `${s.libelle_court} · ${s.libelle_long}` })),
        ]}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" disabled={pending}>
          Créer le produit
        </Button>
      </DialogFooter>
    </form>
  );
}
