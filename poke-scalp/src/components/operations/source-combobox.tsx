"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { SelectOption } from "@/components/forms/select-field";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { creerSourceAction } from "@/server/actions/operation.action";
import { BoutonAjoutLibre } from "./produit-combobox";

const memeNom = (a: string, b: string) => a.localeCompare(b, "fr", { sensitivity: "base" }) === 0;

// Source d'un achat ou d'une vente : une de la liste, ou un nom écrit, ajouté pour l'utilisateur seul.
export function useSource({ options, value, onChange }: { options: SelectOption[]; value: string; onChange: (id: string) => void }) {
  // Ajoutée à l'instant, avant que la liste soit relue.
  const [ajoutee, setAjoutee] = useState<SelectOption | null>(null);
  const [texte, setTexte] = useState("");
  const [ouverte, setOuverte] = useState(false);
  const [pending, startTransition] = useTransition();
  const liste = ajoutee && !options.some((o) => o.value === ajoutee.value) ? [ajoutee, ...options] : options;
  const choisie = liste.find((o) => o.value === value) ?? null;
  const nom = texte.trim().replace(/\s+/g, " ");
  const connue = liste.find((o) => memeNom(o.label, nom)) ?? null;

  // À appeler avant d'enregistrer : un nom écrit mais pas encore choisi est pris tel quel. Renvoie l'id ("" : aucune
  // source), ou null si l'ajout a échoué.
  const valider = async (): Promise<string | null> => {
    if (value || !nom) return value;
    if (connue) {
      onChange(connue.value);
      return connue.value;
    }
    const result = await creerSourceAction({ libelle: nom });
    if (!result.ok) {
      toast.error(result.error);
      return null;
    }
    setAjoutee({ value: result.data.id_source, label: result.data.libelle });
    onChange(result.data.id_source);
    setOuverte(false);
    return result.data.id_source;
  };

  return {
    liste,
    choisie,
    connue,
    texte,
    setTexte,
    ouverte,
    setOuverte,
    choisir: (option: SelectOption | null) => onChange(option?.value ?? ""),
    valider,
    ajout: nom && !connue && !value ? { pending, onAjouter: () => startTransition(async () => void (await valider())) } : null,
  };
}

export function SourceCombobox({ id, source, invalid }: { id: string; source: ReturnType<typeof useSource>; invalid?: boolean }) {
  const { liste, choisie, choisir, texte, setTexte, ouverte, setOuverte, ajout } = source;
  return (
    <Combobox
      items={liste}
      value={choisie}
      onValueChange={choisir}
      open={ouverte}
      onOpenChange={setOuverte}
      onInputValueChange={(nouveau, details) => {
        // Liste refermée sans choix : le nom écrit reste dans le champ.
        if (details.reason === "input-clear") return;
        setTexte(nouveau);
        // Nom modifié : ce n'est plus la source choisie.
        if (details.reason === "input-change" && choisie && nouveau !== choisie.label) choisir(null);
      }}
      inputValue={choisie?.label ?? texte}
      itemToStringLabel={(o) => o.label}
      itemToStringValue={(o) => o.value}
      isItemEqualToValue={(a, b) => a.value === b.value}
    >
      <ComboboxInput id={id} placeholder="Choisir ou écrire" aria-invalid={invalid} maxLength={50} className="h-11 w-full md:h-10" />
      <ComboboxContent>
        {ajout && <BoutonAjoutLibre libelle="Ajouter" {...ajout} />}
        <ComboboxEmpty className={ajout ? "group-data-empty/combobox-content:hidden" : undefined}>Aucune source trouvée</ComboboxEmpty>
        <ComboboxList>
          {(option: SelectOption) => (
            <ComboboxItem key={option.value} value={option}>
              <span className="truncate">{option.label}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
