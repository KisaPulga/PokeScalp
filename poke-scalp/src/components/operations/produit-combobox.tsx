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

export function produitLabel(produit: ProduitOption): string {
  return produit.serie_libelle ? `${produit.nom} · ${produit.serie_libelle}` : produit.nom;
}

// Recherche d'un produit dans le catalogue (déjà filtré par type d'article).
export function ProduitCombobox({
  id,
  produits,
  value,
  onChange,
  onInputChange,
  disabled,
  invalid,
  placeholder,
}: {
  id: string;
  produits: ProduitOption[];
  value: ProduitOption | null;
  onChange: (produit: ProduitOption | null) => void;
  onInputChange: (text: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  placeholder: string;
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
        <ComboboxEmpty>Aucun produit trouvé</ComboboxEmpty>
        <ComboboxList>
          {(produit: ProduitOption) => (
            <ComboboxItem key={produit.id_produit} value={produit}>
              <span className="truncate">{produitLabel(produit)}</span>
              {produit.statut === "pending" && (
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">en attente</span>
              )}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
