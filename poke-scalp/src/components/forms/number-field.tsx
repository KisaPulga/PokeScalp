"use client";

import { useState } from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";

// "12,5" ou "12.5" -> 12.5 ; vide ou invalide -> NaN (refusé par le schéma zod).
function parse(text: string): number {
  const clean = text.replace(/\s/g, "").replace(",", ".");
  return clean === "" || !/^-?\d*\.?\d*$/.test(clean) ? NaN : Number(clean);
}

function format(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value).replace(".", ",") : "";
}

type NumberInputProps = {
  value: unknown;
  onChange: (value: number) => void;
  onBlur?: () => void;
  id: string;
  invalid?: boolean;
  decimal?: boolean;
  suffix?: string;
  placeholder?: string;
};

// Saisie libre (virgule acceptée) : le texte tapé est gardé tel quel, le formulaire reçoit un nombre.
export function NumberInput({ value, onChange, onBlur, id, invalid, decimal, suffix, placeholder }: NumberInputProps) {
  const [text, setText] = useState(() => format(value));
  // Valeur changée de l'extérieur (reset, calcul...) : on resynchronise le texte.
  if (!Object.is(parse(text), value) && format(value) !== text) {
    setText(format(value));
  }

  return (
    <InputGroup className="h-11 md:h-10">
      <InputGroupInput
        id={id}
        inputMode={decimal ? "decimal" : "numeric"}
        autoComplete="off"
        placeholder={placeholder}
        aria-invalid={invalid}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parse(e.target.value));
        }}
        onBlur={onBlur}
      />
      {suffix && (
        <InputGroupAddon align="inline-end">
          <InputGroupText>{suffix}</InputGroupText>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  decimal,
  suffix,
  placeholder,
}: {
  control: Control<T>;
  name: Path<T>;
  label: string;
  description?: string;
  decimal?: boolean;
  suffix?: string;
  placeholder?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <NumberInput
            id={name}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            invalid={fieldState.invalid}
            decimal={decimal}
            suffix={suffix}
            placeholder={placeholder}
          />
          {description && !fieldState.error && <FieldDescription>{description}</FieldDescription>}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
