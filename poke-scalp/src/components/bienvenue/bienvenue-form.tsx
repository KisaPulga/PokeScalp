"use client";

import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { PseudoStatus } from "@/components/auth/pseudo-status";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { ChoixTheme } from "@/components/profil/choix-theme";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useActionForm } from "@/hooks/use-action-form";
import { bienvenueSchema, type BienvenueInput } from "@/schemas/auth.schema";
import { terminerBienvenueAction } from "@/server/actions/user.action";

type BienvenueFormProps = {
  // Pseudo déjà choisi (ancien compte).
  pseudo?: string;
  random: boolean;
  // Il reste des opérations Random : l'option ne peut pas être désactivée (la base le vérifie aussi).
  randomBloque: boolean;
};

// Les trois choix de la page de bienvenue. La couleur s'applique au toucher ; le reste est enregistré avec le bouton.
export function BienvenueForm({ pseudo: actuel, random, randomBloque }: BienvenueFormProps) {
  const form = useForm<BienvenueInput>({
    resolver: zodResolver(bienvenueSchema),
    defaultValues: { pseudo: actuel ?? "", random },
    mode: "onTouched",
  });
  const { onSubmit, pending, formError } = useActionForm(form, terminerBienvenueAction);
  const pseudo = useWatch({ control: form.control, name: "pseudo" });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Choix numero={1} id="choix-pseudo" titre="Choisis ton pseudo">
        <TextField
          control={form.control}
          name="pseudo"
          label="Pseudo"
          autoComplete="username"
          description={<PseudoStatus pseudo={pseudo} actuel={actuel} />}
        />
      </Choix>

      <Choix numero={2} id="choix-theme" titre="Choisis ta couleur">
        <ChoixTheme labelledBy="choix-theme" />
      </Choix>

      <Choix
        numero={3}
        id="choix-random"
        titre={
          <>
            Active <span className="text-random">Random</span> si tu veux
          </>
        }
        cote={
          <Controller
            control={form.control}
            name="random"
            render={({ field }) => (
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                disabled={randomBloque}
                aria-labelledby="choix-random"
                aria-describedby="choix-random-aide"
                className="data-checked:bg-random"
              />
            )}
          />
        }
      >
        <p id="choix-random-aide" className="text-sm text-muted-foreground">
          {randomBloque
            ? "Déjà activée : tu as des achats ou des ventes Random dans ton historique."
            : "Une catégorie en plus pour acheter et revendre d'autres objets, sans rapport avec Pokémon."}
        </p>
      </Choix>

      {formError && <FormAlert>{formError}</FormAlert>}
      <SubmitButton pending={pending}>C&apos;est parti</SubmitButton>
      <p className="text-center text-xs text-muted-foreground">Tu pourras tout changer plus tard dans Profil.</p>
    </form>
  );
}

function Choix({
  numero,
  id,
  titre,
  cote,
  children,
}: {
  numero: number;
  id: string;
  titre: ReactNode;
  // À droite du titre (ex. un interrupteur).
  cote?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="gap-4 p-5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary"
        >
          {numero}
        </span>
        <h2 id={id} className="min-w-0 flex-1 font-medium">
          {titre}
        </h2>
        {cote}
      </div>
      {children}
    </Card>
  );
}
