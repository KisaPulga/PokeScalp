"use client";

import { Drapeau } from "@/components/drapeau";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { LANGUES, LANGUE_LABEL, type Langue } from "@/lib/langue";

// Langue de l'article : boutons radio avec le drapeau.
export function LangueField({
  value,
  onChange,
  disabled,
}: {
  value: Langue;
  onChange: (langue: Langue) => void;
  disabled?: boolean;
}) {
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">Langue</FieldLegend>
      <RadioGroup
        aria-label="Langue"
        value={value}
        onValueChange={(v) => onChange(v as Langue)}
        disabled={disabled}
        className="flex flex-wrap gap-x-5 gap-y-3"
      >
        {LANGUES.map((langue) => (
          <Field key={langue} orientation="horizontal" className="w-auto">
            <RadioGroupItem value={langue} id={`langue-${langue}`} />
            <FieldLabel htmlFor={`langue-${langue}`} className="gap-1.5 font-normal">
              <Drapeau langue={langue} muet />
              {LANGUE_LABEL[langue]}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
