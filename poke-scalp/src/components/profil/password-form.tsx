"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { changePasswordSchema, type ChangePasswordInput } from "@/schemas/auth.schema";
import { changePasswordAction } from "@/server/actions/user.action";

const VIDE: ChangePasswordInput = { current: "", password: "", confirmation: "" };

export function PasswordForm() {
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: VIDE,
    mode: "onTouched",
  });
  const { onSubmit, pending, formError } = useActionForm(form, changePasswordAction, () => {
    toast.success("Mot de passe modifié");
    form.reset(VIDE);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <TextField control={form.control} name="current" label="Mot de passe actuel" type="password" autoComplete="current-password" />
      <TextField
        control={form.control}
        name="password"
        label="Nouveau mot de passe"
        type="password"
        autoComplete="new-password"
        description="8 caractères minimum."
      />
      <TextField control={form.control} name="confirmation" label="Confirmation" type="password" autoComplete="new-password" />
      {formError && <FormAlert>{formError}</FormAlert>}
      <Button type="submit" className="h-11 sm:w-fit md:h-9" disabled={pending}>
        Changer le mot de passe
      </Button>
    </form>
  );
}
