"use client";

import { useState } from "react";
import { BoutonAjoutLibre } from "@/components/operations/produit-combobox";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { memeNom } from "@/lib/abonnement";

// Nom d'un abonnement : un de la liste, ou un nom écrit. value : le texte du champ, tel quel.
export function NomCombobox({
  id,
  noms,
  value,
  onChange,
  invalid,
}: {
  id: string;
  noms: string[];
  value: string;
  onChange: (nom: string) => void;
  invalid?: boolean;
}) {
  const [ouverte, setOuverte] = useState(false);
  const nouveau = value.trim() !== "" && !noms.some((n) => memeNom(n, value));

  return (
    <Combobox
      items={noms}
      value={noms.find((n) => n === value) ?? null}
      onValueChange={(nom) => nom && onChange(nom)}
      open={ouverte}
      onOpenChange={setOuverte}
      inputValue={value}
      onInputValueChange={(texte, details) => {
        // Seulement ce que l'utilisateur tape : la liste refermée sans choix n'efface pas le nom écrit.
        if (details.reason === "input-change") onChange(texte);
      }}
    >
      <ComboboxInput id={id} placeholder="Choisir ou écrire" aria-invalid={invalid} maxLength={60} className="h-11 w-full md:h-10" />
      <ComboboxContent>
        {nouveau && <BoutonAjoutLibre libelle="Ajouter" onAjouter={() => setOuverte(false)} pending={false} />}
        <ComboboxEmpty className={nouveau ? "group-data-empty/combobox-content:hidden" : undefined}>Aucun abonnement trouvé</ComboboxEmpty>
        <ComboboxList>
          {(nom: string) => (
            <ComboboxItem key={nom} value={nom}>
              <span className="truncate">{nom}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
