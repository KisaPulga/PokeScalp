"use client";

import type { ComponentProps, ReactNode } from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "./password-input";

type InputProps = Omit<ComponentProps<"input">, "name" | "value" | "defaultValue" | "onChange" | "onBlur" | "ref">;

type TextFieldProps<T extends FieldValues> = InputProps & {
  control: Control<T>;
  name: Path<T>;
  label: string;
  // Texte d'aide sous le champ (masqué quand une erreur s'affiche).
  description?: ReactNode;
  // Élément à droite du libellé (ex. lien "Mot de passe oublié ?").
  labelAction?: ReactNode;
};

// Champ texte relié à React Hook Form : libellé, saisie, aide et message d'erreur.
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  labelAction,
  type,
  ...inputProps
}: TextFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const props = {
          ...inputProps,
          ...field,
          id: name,
          "aria-invalid": fieldState.invalid,
          className: "h-11 md:h-10",
        };
        return (
          <Field data-invalid={fieldState.invalid || undefined}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor={name}>{label}</FieldLabel>
              {labelAction}
            </div>
            {type === "password" ? <PasswordInput {...props} /> : <Input type={type} {...props} />}
            {description && !fieldState.error && <FieldDescription>{description}</FieldDescription>}
            <FieldError errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}
