"use client";

import { Loader2Icon, PlusIcon } from "lucide-react";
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

export type AjoutLibre = { texte: string; onAjouter: () => void; pending: boolean };

// Texte tapé absent de la liste : bouton doré en haut de la liste déroulante.
export function BoutonAjoutLibre({ libelle, onAjouter, pending }: Omit<AjoutLibre, "texte"> & { libelle: string }) {
  return (
    <button
      type="button"
      // Garde le focus dans le champ : la liste ne se ferme pas avant le clic.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onAjouter}
      disabled={pending}
      className="m-1 flex min-h-10 w-[calc(100%-0.5rem)] items-center gap-2 rounded-md bg-primary px-3 py-2 text-left text-sm font-medium text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
    >
      {pending ? <Loader2Icon className="size-4 shrink-0 animate-spin" /> : <PlusIcon className="size-4 shrink-0" />}
      <span className="truncate">{libelle}</span>
    </button>
  );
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
  effacable = false,
  ajoutLibre = null,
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
  // Croix à droite du champ (produit choisi ou texte tapé) pour tout effacer d'un coup.
  effacable?: boolean;
  // « Autre » : texte tapé absent de la liste, proposé en haut de la liste déroulante (visible même clavier ouvert).
  ajoutLibre?: AjoutLibre | null;
}) {
  return (
    <Combobox
      items={produits}
      value={value}
      onValueChange={(produit) => onChange(produit)}
      onInputValueChange={(text, details) => {
        // Liste refermée sans choix : le champ se vide tout seul, mais l'article libre écrit est gardé.
        if (libre && details.reason === "input-clear") return;
        onInputChange(text);
      }}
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
        showClear={effacable && !disabled}
        className="h-11 w-full md:h-10"
      />
      <ComboboxContent>
        {ajoutLibre && <BoutonAjoutLibre libelle={`Utiliser « ${ajoutLibre.texte} »`} onAjouter={ajoutLibre.onAjouter} pending={ajoutLibre.pending} />}
        <ComboboxEmpty className={ajoutLibre ? "group-data-empty/combobox-content:hidden" : undefined}>
          Aucun produit trouvé
        </ComboboxEmpty>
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
