"use client";

import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PseudoStatus } from "@/components/auth/pseudo-status";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { useActionForm } from "@/hooks/use-action-form";
import { updatePseudoSchema, type UpdatePseudoInput } from "@/schemas/auth.schema";
import { updatePseudoAction } from "@/server/actions/user.action";

export function PseudoForm({ pseudo }: { pseudo: string }) {
  const router = useRouter();
  const form = useForm<UpdatePseudoInput>({
    resolver: zodResolver(updatePseudoSchema),
    defaultValues: { pseudo },
    mode: "onTouched",
  });
  const { onSubmit, pending, formError } = useActionForm(form, updatePseudoAction, (nouveau) => {
    toast.success("Pseudo modifié");
    form.reset({ pseudo: nouveau });
    router.refresh();
  });
  const saisi = useWatch({ control: form.control, name: "pseudo" });
  const inchange = saisi.trim() === pseudo;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <TextField
        control={form.control}
        name="pseudo"
        label="Pseudo"
        autoComplete="username"
        description={<PseudoStatus pseudo={saisi} actuel={pseudo} />}
      />
      {formError && <FormAlert>{formError}</FormAlert>}
      <Button type="submit" className="h-11 sm:w-fit md:h-9" disabled={pending || inchange}>
        Enregistrer le pseudo
      </Button>
    </form>
  );
}
