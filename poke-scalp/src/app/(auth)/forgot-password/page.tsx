"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheckIcon } from "lucide-react";
import { FieldGroup } from "@/components/ui/field";
import { AuthCard } from "@/components/auth/auth-card";
import { TextLink } from "@/components/auth/text-link";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/schemas/auth.schema";
import { forgotPasswordAction } from "@/server/actions/auth.action";

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
    mode: "onTouched",
  });
  const { onSubmit, pending, formError } = useActionForm(form, forgotPasswordAction, () =>
    setSentTo(form.getValues("email"))
  );
  const footer = <TextLink href="/signin">Retour à la connexion</TextLink>;

  if (sentTo) {
    return (
      <AuthCard title="Vérifie ta boîte mail" footer={footer}>
        <div className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
          <MailCheckIcon className="size-10 text-primary" />
          <p>
            Si un compte existe pour <span className="font-medium text-foreground">{sentTo}</span>, un lien pour
            choisir un nouveau mot de passe vient d&apos;être envoyé. Ouvre-le dans ce navigateur.
          </p>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Mot de passe oublié"
      description="Indique ton email, on t'envoie un lien pour en choisir un nouveau."
      footer={footer}
    >
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
          {formError && <FormAlert>{formError}</FormAlert>}
          <SubmitButton pending={pending}>Envoyer le lien</SubmitButton>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}
