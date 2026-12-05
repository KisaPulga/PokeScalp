"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormAlert } from "@/components/forms/form-alert";
import { Field, FieldLabel } from "@/components/ui/field";
import { SelectField } from "@/components/forms/select-field";
import { SerieCombobox } from "./serie-combobox";
import { TextField } from "@/components/forms/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { precisionsDe, typesPrincipaux } from "@/lib/type-item";
import { createProduitAction } from "@/server/actions/operation.action";
import { produitSchema, type ProduitInput } from "@/schemas/operation.schema";
import type { Catalogue, ProduitOption } from "@/server/services/catalogue.service";

const SANS_PRECISION = "aucune";

// id_type_item = type principal ; precision = ETB, Display… ou "aucune" ; id_serie "" = sans série.
type FormValues = { nom: string; id_type_item: string; precision: string; id_serie: string };

// Proposer un nouveau produit : il est créé "en attente" et utilisable tout de suite par son créateur.
export function ProduitDialog({
  open,
  onOpenChange,
  catalogue,
  defaultNom,
  defaultTypeItem,
  defaultPrecision,
  defaultSerie,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalogue: Pick<Catalogue, "types" | "series" | "blocs">;
  defaultNom: string;
  defaultTypeItem: string;
  defaultPrecision: string;
  // Série déjà choisie dans le formulaire ("" = aucune).
  defaultSerie: string;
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
            defaultValues={{
              nom: defaultNom,
              id_type_item: defaultTypeItem,
              precision: defaultPrecision || SANS_PRECISION,
              id_serie: defaultSerie,
            }}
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

// Côté formulaire, "sans série" vaut "" ; il devient null à l'envoi.
const formSchema = produitSchema.extend({ id_serie: z.string(), precision: z.string() });

// `precisionsValides` : précisions du type principal choisi (une précision restée d'un autre type est ignorée).
function toInput({ precision, ...values }: FormValues, precisionsValides: string[]): ProduitInput {
  return {
    ...values,
    // Le produit prend le type le plus précis choisi.
    id_type_item: precisionsValides.includes(precision) ? precision : values.id_type_item,
    id_serie: values.id_serie || null,
  };
}

function ProduitForm({
  catalogue,
  defaultValues,
  onCancel,
  onCreated,
}: {
  catalogue: Pick<Catalogue, "types" | "series" | "blocs">;
  defaultValues: FormValues;
  onCancel: () => void;
  onCreated: (produit: ProduitOption) => void;
}) {
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues });
  const principal = useWatch({ control: form.control, name: "id_type_item" });
  const precisions = precisionsDe(catalogue.types, principal);
  const { onSubmit, pending, formError } = useActionForm(
    form,
    (values) =>
      createProduitAction(
        toInput(values, precisionsDe(catalogue.types, values.id_type_item).map((t) => t.id_type_item))
      ),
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
        options={typesPrincipaux(catalogue.types).map((t) => ({ value: t.id_type_item, label: t.libelle }))}
      />
      {precisions.length > 0 && (
        <SelectField
          control={form.control}
          name="precision"
          label="Précision (facultatif)"
          options={[
            { value: SANS_PRECISION, label: "Aucune" },
            ...precisions.map((t) => ({ value: t.id_type_item, label: t.libelle })),
          ]}
        />
      )}
      <Field>
        <FieldLabel htmlFor="produit-serie">Série (facultatif)</FieldLabel>
        <Controller
          control={form.control}
          name="id_serie"
          render={({ field }) => (
            <SerieCombobox
              id="produit-serie"
              series={catalogue.series}
              blocs={catalogue.blocs}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </Field>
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
