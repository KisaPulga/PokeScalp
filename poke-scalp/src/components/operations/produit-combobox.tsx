"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import type { ProduitOption } from "@/server/services/catalogue.service";

// La série n'est ajoutée que si le nom ne la contient pas déjà (ex. « ETB Règne Delta »).
export function produitLabel(produit: ProduitOption): string {
  const serie = produit.serie_libelle;
  return serie && !produit.nom.toLowerCase().includes(serie.toLowerCase()) ? `${produit.nom} · ${serie}` : produit.nom;
}

// Le catalogue compte des milliers de produits : on n'en affiche qu'une partie, la recherche affine.
const MAX_RESULTATS = 100;

// Recherche d'un produit dans le catalogue (déjà filtré par type d'article et par série).
export function ProduitCombobox({
  id,
  produits,
  value,
  onChange,
  onInputChange,
  disabled,
  invalid,
  placeholder,
  libre = false,
}: {
  id: string;
  produits: ProduitOption[];
  value: ProduitOption | null;
  onChange: (produit: ProduitOption | null) => void;
  onInputChange: (text: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  placeholder: string;
  // Articles libres (type « Autre ») : on peut écrire un nom absent de la liste ; pas de mention « en attente ».
  libre?: boolean;
}) {
  return (
    <Combobox
      items={produits}
      value={value}
      onValueChange={(produit) => onChange(produit)}
      onInputValueChange={(text) => onInputChange(text)}
      itemToStringLabel={produitLabel}
      itemToStringValue={(p) => p.id_produit}
      isItemEqualToValue={(a, b) => a.id_produit === b.id_produit}
      limit={MAX_RESULTATS}
      disabled={disabled}
    >
      <ComboboxInput
        id={id}
        placeholder={placeholder}
        aria-invalid={invalid}
        disabled={disabled}
        className="h-11 w-full md:h-10"
      />
      <ComboboxContent>
        <ComboboxEmpty>{libre ? "Nouvel article : utilise le bouton sous le champ" : "Aucun produit trouvé"}</ComboboxEmpty>
        <ComboboxList>
          {(produit: ProduitOption) => (
            <ComboboxItem key={produit.id_produit} value={produit}>
              <span className="truncate">{produitLabel(produit)}</span>
              {produit.statut === "pending" && !libre && (
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">en attente</span>
              )}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
