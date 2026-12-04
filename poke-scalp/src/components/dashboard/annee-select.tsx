"use client";

import { useRouter } from "next/navigation";
import { SimpleSelect } from "@/components/forms/select-field";

// Choix de l'année affichée (le lien de chaque année est préparé par la page).
export function AnneeSelect({ annee, liens }: { annee: number; liens: { annee: number; href: string }[] }) {
  const router = useRouter();
  return (
    <div className="w-full sm:w-32">
      <SimpleSelect
        options={liens.map((l) => ({ value: String(l.annee), label: String(l.annee) }))}
        value={String(annee)}
        onChange={(value) => {
          const lien = liens.find((l) => String(l.annee) === value);
          if (lien) router.push(lien.href, { scroll: false });
        }}
      />
    </div>
  );
}
