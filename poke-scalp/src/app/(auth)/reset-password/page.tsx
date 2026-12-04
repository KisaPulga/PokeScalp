"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FieldGroup } from "@/components/ui/field";
import { AuthCard } from "@/components/auth/auth-card";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { resetPasswordSchema, type ResetPasswordInput } from "@/schemas/auth.schema";
import { resetPasswordAction } from "@/server/actions/auth.action";

// Page atteinte via le lien "mot de passe oublié" : l'utilisateur y est déjà connecté
// (sinon le proxy le renvoie vers la connexion).
export default function ResetPasswordPage() {
  const router = useRouter();
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmation: "" },
    mode: "onTouched",
  });
  const { onSubmit, pending, formError } = useActionForm(form, resetPasswordAction, () => {
    toast.success("Mot de passe modifié");
    router.replace("/main");
  });

  return (
    <AuthCard title="Nouveau mot de passe" description="Choisis le mot de passe que tu utiliseras pour te connecter.">
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-4">
          <TextField
            control={form.control}
            name="password"
            label="Nouveau mot de passe"
            type="password"
            autoComplete="new-password"
            description="8 caractères minimum."
          />
          <TextField
            control={form.control}
            name="confirmation"
            label="Confirmation"
            type="password"
            autoComplete="new-password"
          />
          {formError && <FormAlert>{formError}</FormAlert>}
          <SubmitButton pending={pending}>Enregistrer</SubmitButton>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}
