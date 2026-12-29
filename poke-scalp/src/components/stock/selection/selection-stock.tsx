"use client";

import { Suspense, useMemo, useState } from "react";
import { MegaphoneIcon, ShoppingCartIcon, XIcon } from "lucide-react";
import type { SelectOption } from "@/components/forms/select-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { pluriel } from "@/lib/format";
import { prixVise } from "@/lib/prix-vise";
import { type Selection, lignesChoisies } from "@/lib/selection";
import type { LigneStock, LotStock } from "@/lib/stock";
import { Annonce } from "./annonce-dialog";
import { VenteGroupee } from "./vente-dialog";

// Barre des articles choisis : en faire une annonce, ou les vendre. Elle reste visible pendant qu'on parcourt le stock.
// Ce qui est écrit dans les fenêtres est gardé tant que la sélection est ouverte.
export function SelectionStock({
  lots,
  selection,
  sources,
  onFin,
}: {
  lots: LotStock[];
  selection: Selection;
  sources: Promise<SelectOption[]>;
  onFin: () => void;
}) {
  const [fenetre, setFenetre] = useState<"annonce" | "vente" | null>(null);
  const [quantites, setQuantites] = useState<Record<string, number>>({});
  const [souhaites, setSouhaites] = useState<Record<string, number>>({});
  const [vendus, setVendus] = useState<Record<string, number>>({});
  const lignes = useMemo(() => lignesChoisies(lots, selection), [lots, selection]);

  const quantite = (l: LigneStock) => Math.min(quantites[l.cle] ?? 1, l.quantite);
  const changerQuantite = (l: LigneStock, q: number) => setQuantites((tous) => ({ ...tous, [l.cle]: q }));

  return (
    <>
      <div
        role="region"
        aria-label="Articles sélectionnés"
        className="sticky bottom-[calc(6.25rem+env(safe-area-inset-bottom))] z-20 flex flex-col gap-2 rounded-xl border border-primary/60 bg-popover p-3 shadow-lg bas:bottom-3 sm:flex-row sm:items-center lg:bottom-4"
      >
        <div className="flex items-center justify-between gap-2 sm:flex-1">
          <p aria-live="polite" className="text-sm font-medium">
            {lignes.length === 0 ? "Touche les articles" : pluriel(lignes.length, "article sélectionné", "articles sélectionnés")}
          </p>
          {/* Le bouton « Annuler » est en haut de la page : on peut aussi arrêter d'ici. */}
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Annuler la sélection" onClick={onFin}>
            <XIcon />
          </Button>
        </div>
        {lignes.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="lg" className="h-11 px-2 md:h-10" onClick={() => setFenetre("annonce")}>
              <MegaphoneIcon className="max-[22rem]:hidden" />
              Créer une annonce
            </Button>
            <Button type="button" variant="vente" size="lg" className="h-11 md:h-10" onClick={() => setFenetre("vente")}>
              <ShoppingCartIcon />
              Vendre
            </Button>
          </div>
        )}
      </div>
      <Dialog open={fenetre !== null} onOpenChange={(open) => !open && setFenetre(null)}>
        <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-lg">
          {fenetre === "annonce" && (
            <Annonce
              lignes={lignes}
              quantites={quantite}
              onQuantite={changerQuantite}
              prix={(l) => souhaites[l.cle] ?? prixVise(l).vise ?? NaN}
              onPrix={(l, p) => setSouhaites((tous) => ({ ...tous, [l.cle]: p }))}
            />
          )}
          {fenetre === "vente" && (
            <Suspense>
              <VenteGroupee
                lignes={lignes}
                sources={sources}
                quantites={quantite}
                onQuantite={changerQuantite}
                prix={(l) => vendus[l.cle] ?? NaN}
                onPrix={(l, p) => setVendus((tous) => ({ ...tous, [l.cle]: p }))}
                onVendu={onFin}
              />
            </Suspense>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
