"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheckIcon } from "lucide-react";
import { FieldGroup } from "@/components/ui/field";
import { AuthCard } from "@/components/auth/auth-card";
import { PseudoStatus } from "@/components/auth/pseudo-status";
import { TextLink } from "@/components/auth/text-link";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { signUpSchema, type SignUpInput } from "@/schemas/auth.schema";
import { signUpAction } from "@/server/actions/auth.action";

export default function SignUpPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { pseudo: "", email: "", password: "" },
    mode: "onTouched",
  });
  const { onSubmit, pending, formError } = useActionForm(form, signUpAction, () =>
    setSentTo(form.getValues("email"))
  );

  if (sentTo) {
    return (
      <AuthCard title="Vérifie ta boîte mail" footer={<TextLink href="/signin">Retour à la connexion</TextLink>}>
        <div className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
          <MailCheckIcon className="size-10 text-primary" />
          <p>
            Un lien de confirmation a été envoyé à <span className="font-medium text-foreground">{sentTo}</span>.
            Ouvre-le dans ce navigateur pour activer ton compte.
          </p>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Créer un compte"
      description="Suis ton stock et ta rentabilité en quelques secondes."
      footer={
        <>
          Déjà un compte ? <TextLink href="/signin">Connecte-toi</TextLink>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          <TextField
            control={form.control}
            name="pseudo"
            label="Pseudo"
            autoComplete="username"
            description={<PseudoField control={form.control} />}
          />
          <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
          <TextField
            control={form.control}
            name="password"
            label="Mot de passe"
            type="password"
            autoComplete="new-password"
            description="8 caractères minimum."
          />
          {formError && <FormAlert>{formError}</FormAlert>}
          <SubmitButton pending={pending}>S&apos;inscrire</SubmitButton>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

function PseudoField({ control }: { control: ReturnType<typeof useForm<SignUpInput>>["control"] }) {
  return <PseudoStatus pseudo={useWatch({ control, name: "pseudo" })} />;
}
