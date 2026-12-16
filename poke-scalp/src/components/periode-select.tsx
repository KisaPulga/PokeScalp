"use client";

import { useRouter } from "next/navigation";
import { SimpleSelect } from "@/components/forms/select-field";
import { cn } from "@/lib/utils";

// Choix d'une semaine, d'un mois ou d'une année précis (le lien de chaque choix est préparé par la page).
export function PeriodeSelect({
  valeur,
  liens,
  label,
  className,
}: {
  valeur: string;
  liens: { cle: string; label: string; href: string }[];
  label: string;
  className?: string;
}) {
  const router = useRouter();
  return (
    <div className={cn("w-full sm:w-auto sm:min-w-32", className)} aria-label={label}>
      <SimpleSelect
        options={liens.map((l) => ({ value: l.cle, label: l.label }))}
        value={valeur}
        onChange={(value) => {
          const lien = liens.find((l) => l.cle === value);
          if (lien) router.push(lien.href, { scroll: false });
        }}
      />
    </div>
  );
}
