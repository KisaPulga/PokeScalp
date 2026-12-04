"use client";

import { useState, useTransition } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import type { ActionResult } from "@/lib/action-result";

// Relie un formulaire React Hook Form à une server action :
// - envoie les valeurs validées côté navigateur,
// - affiche les erreurs renvoyées par le serveur sous les bons champs,
// - expose un message d'erreur global et l'état "en cours".
export function useActionForm<T extends FieldValues, R>(
  form: UseFormReturn<T>,
  action: (values: T) => Promise<ActionResult<R>>,
  onSuccess?: (data: R) => void
) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await action(values);
      // undefined : l'action a redirigé (redirect() de Next.js)
      if (!result) return;
      if (result.ok) {
        onSuccess?.(result.data);
        return;
      }
      const fieldErrors = Object.entries(result.fieldErrors ?? {});
      fieldErrors.forEach(([name, message]) => form.setError(name as Path<T>, { message }, { shouldFocus: true }));
      if (fieldErrors.length === 0) setFormError(result.error);
    });
  });

  return { onSubmit, pending, formError };
}
