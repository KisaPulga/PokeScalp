"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SimpleSelect } from "@/components/forms/select-field";
import { cn } from "@/lib/utils";

type Option = { cle: string; label: string; href?: string };

// Choix d'une semaine, d'un mois ou d'une année précis. onChoisir : la page se met à jour elle-même ;
// sinon chaque option porte le lien préparé par la page.
export function PeriodeSelect({
  valeur,
  options,
  onChoisir,
  label,
  className,
}: {
  valeur: string;
  options: Option[];
  onChoisir?: (cle: string) => void;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Le choix s'affiche tout de suite, sans attendre la page.
  const [affichee, setAffichee] = useOptimistic(valeur);
  return (
    <div className={cn("w-full transition-opacity sm:w-auto sm:min-w-32", pending && "opacity-60", className)} aria-label={label}>
      <SimpleSelect
        options={options.map((o) => ({ value: o.cle, label: o.label }))}
        value={affichee}
        onChange={(cle) => {
          if (onChoisir) return onChoisir(cle);
          const href = options.find((o) => o.cle === cle)?.href;
          if (!href) return;
          startTransition(() => {
            setAffichee(cle);
            router.push(href, { scroll: false });
          });
        }}
      />
    </div>
  );
}
