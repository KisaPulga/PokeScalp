"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FieldGroup } from "@/components/ui/field";
import { AuthCard } from "@/components/auth/auth-card";
import { TextLink } from "@/components/auth/text-link";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { signInSchema, type SignInInput } from "@/schemas/auth.schema";
import { signInAction } from "@/server/actions/auth.action";

export default function SignInPage() {
  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });
  const { onSubmit, pending, formError } = useActionForm(form, signInAction);

  return (
    <AuthCard
      title="Connexion"
      description="Content de te revoir !"
      footer={
        <>
          Pas encore de compte ? <TextLink href="/signup">Inscris-toi</TextLink>
        </>
      }
    >
      <Suspense fallback={null}>
        <LinkError />
      </Suspense>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
          <TextField
            control={form.control}
            name="password"
            label="Mot de passe"
            type="password"
            autoComplete="current-password"
            labelAction={
              <TextLink href="/forgot-password" className="text-xs font-normal">
                Mot de passe oublié ?
              </TextLink>
            }
          />
          {formError && <FormAlert>{formError}</FormAlert>}
          <SubmitButton pending={pending}>Se connecter</SubmitButton>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

// Affiché quand un lien reçu par email (confirmation, mot de passe) est invalide ou expiré.
function LinkError() {
  const searchParams = useSearchParams();
  if (searchParams.get("erreur") !== "lien") return null;
  return <FormAlert>Ce lien est invalide ou a expiré. Ouvre-le dans le navigateur où tu as fait la demande, ou refais-la.</FormAlert>;
}
