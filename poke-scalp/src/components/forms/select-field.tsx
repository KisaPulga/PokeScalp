"use client";

import type { ReactNode } from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// icone : dessin devant le texte (ex. drapeau de la langue).
export type SelectOption = { value: string; label: string; icone?: ReactNode };

// Liste déroulante simple (valeur texte).
export function SimpleSelect({
  id,
  label,
  options,
  value,
  onChange,
  placeholder,
  disabled,
  invalid,
}: {
  id?: string;
  // Sans libellé visible à côté : lu par les lecteurs d'écran.
  label?: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const choisie = options.find((option) => option.value === value);
  return (
    <Select
      items={options}
      value={value || null}
      onValueChange={(v) => onChange(typeof v === "string" ? v : "")}
      disabled={disabled}
    >
      <SelectTrigger id={id} aria-label={label} aria-invalid={invalid} className="w-full data-[size=default]:h-11 md:data-[size=default]:h-10">
        <SelectValue placeholder={placeholder}>
          {choisie?.icone && (
            <>
              {choisie.icone}
              {choisie.label}
            </>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.icone}
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// Liste déroulante reliée à React Hook Form.
export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  options,
  placeholder,
  disabled,
}: {
  control: Control<T>;
  name: Path<T>;
  label: string;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <SimpleSelect
            id={name}
            options={options}
            value={field.value ?? ""}
            onChange={field.onChange}
            placeholder={placeholder}
            disabled={disabled}
            invalid={fieldState.invalid}
          />
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
