"use client";

import type { ComponentProps, ReactNode } from "react";
import { XIcon } from "lucide-react";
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
  // Croix à droite du champ pour tout effacer d'un coup.
  effacable?: boolean;
};

// Champ texte relié à React Hook Form : libellé, saisie, aide et message d'erreur.
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  labelAction,
  effacable,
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
          className: effacable && field.value ? "h-11 pr-11 md:h-10" : "h-11 md:h-10",
        };
        const champ =
          type === "password" ? (
            <PasswordInput {...props} />
          ) : effacable ? (
            <div className="relative">
              <Input type={type} {...props} />
              {field.value && !inputProps.disabled && (
                <button
                  type="button"
                  onClick={() => field.onChange("")}
                  aria-label={`Effacer : ${label}`}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>
          ) : (
            <Input type={type} {...props} />
          );
        return (
          <Field data-invalid={fieldState.invalid || undefined}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor={name}>{label}</FieldLabel>
              {labelAction}
            </div>
            {champ}
            {description && !fieldState.error && <FieldDescription>{description}</FieldDescription>}
            <FieldError errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}
