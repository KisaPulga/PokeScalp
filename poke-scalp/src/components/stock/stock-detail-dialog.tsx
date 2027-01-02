"use client";

import { ChevronRightIcon, PencilIcon, ShoppingCartIcon } from "lucide-react";
import { LienPrepare } from "@/components/lien-prepare";
import { PrixTire } from "@/components/prix-tire";
import { ArticlePhoto } from "@/components/article-photo";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatEuro, pluriel } from "@/lib/format";
import { FLUX_LABEL } from "@/lib/labels";
import type { InfosManquantes } from "@/lib/info-manquante";
import { type LigneStock, coutUnitaire, toutTire } from "@/lib/stock";
import { sousTitre } from "@/lib/operation";
import { hrefAvec } from "@/lib/url";
import { ChoixOuverture } from "@/components/operations/choix-ouverture";
import { DeleteOperationButton } from "@/components/operations/delete-operation-button";
import { cn } from "@/lib/utils";
import { TexteInfoManquante } from "./info-manquante";
import { OuvertureButton } from "./ouverture-button";
import { PrixMarche } from "./prix-marche";
import { ReglagePrixVise } from "./prix-vise";

// Détail d'un article en stock : un lot par achat (date, source, quantité restante × prix d'achat).
// Scellé / booster de la Collection : chaque achat a son bouton « Ouvrir », pour choisir exactement lequel on ouvre.
// retour : page du stock affichée (stock ou extension, avec son onglet), où ramène une modification.
export function StockDetailDialog({
  ligne,
  onClose,
  retour,
  choix,
  infos,
}: {
  ligne: LigneStock | null;
  onClose: () => void;
  retour: string;
  // Au-dessus du détail : passer d'une version de la carte à l'autre (onglet Set).
  choix?: React.ReactNode;
  infos?: Promise<InfosManquantes>;
}) {
  const photo = ligne?.image_url ?? null;
  // Carte tirée d'un booster : son prix est calculé, donc en pastille et expliqué.
  const tirees = ligne?.lots.filter((lot) => lot.tiree) ?? [];
  const booster = tirees.find((lot) => lot.booster !== null)?.booster ?? null;
  return (
    <Dialog open={ligne !== null} onOpenChange={(open) => !open && onClose()}>
      {/* grid-cols-1 : le contenu ne dépasse pas de la fenêtre sur un petit téléphone. */}
      <DialogContent className="grid-cols-1">
        {ligne && (
          <>
            <DialogHeader>
              <DialogTitle>{ligne.nom}</DialogTitle>
              <DialogDescription>
                {[sousTitre(ligne), FLUX_LABEL[ligne.flux]].filter(Boolean).join(" · ")}
              </DialogDescription>
            </DialogHeader>
            {choix}
            {infos && <TexteInfoManquante lots={ligne.lots} infos={infos} />}
            <div className={cn("flex items-end justify-between gap-4", ligne.image_dos && "flex-wrap")}>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <PrixMarche ligne={ligne} />
                <p className="text-sm">
                  {toutTire(ligne) ? (
                    <PrixTire>{formatEuro(ligne.cout)}</PrixTire>
                  ) : (
                    <span className="text-lg font-semibold tabular-nums">{formatEuro(ligne.cout)}</span>
                  )}
                  <span className="text-muted-foreground"> · {pluriel(ligne.quantite, "article")}</span>
                </p>
              </div>
              {photo && (
                <span className="flex shrink-0 gap-2">
                  <span className="relative h-36 w-28">
                    <ArticlePhoto url={photo} alt={ligne.image_dos ? `${ligne.nom} (avant)` : ligne.nom} />
                  </span>
                  {ligne.image_dos && (
                    <span className="relative h-36 w-28">
                      <ArticlePhoto url={ligne.image_dos} alt={`${ligne.nom} (dos)`} />
                    </span>
                  )}
                </span>
              )}
            </div>
            {tirees.length > 0 && (
              <ChoixOuverture
                key={`ouverture-${ligne.cle}`}
                ids={tirees.map((lot) => lot.id_operation)}
                idSerie={ligne.id_serie}
                idOuverture={tirees[0].id_ouverture}
                calcul={booster}
                hrefModifier={hrefAvec(`/operations/${tirees[0].id_operation}/modifier`, {}, { retour })}
              />
            )}
            <ReglagePrixVise key={ligne.cle} ligne={ligne} />
            <ul className="divide-y divide-border rounded-lg border border-border">
              {ligne.lots.map((lot) => (
                <li key={lot.id_operation} className="flex items-center">
                  <LienPrepare
                    href={hrefAvec(`/operations/${lot.id_operation}`, {}, { retour })}
                    className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-muted/40"
                  >
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      {formatDate(lot.date_operation)} · {lot.source_libelle}
                    </span>
                    {lot.booster ? (
                      <PrixTire>{`${lot.quantite_restante} × ${formatEuro(coutUnitaire(lot))}`}</PrixTire>
                    ) : (
                      <span className="shrink-0 tabular-nums">
                        {lot.quantite_restante} × {formatEuro(coutUnitaire(lot))}
                      </span>
                    )}
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </LienPrepare>
                  {lot.ouvrable && (
                    <OuvertureButton
                      idOperation={lot.id_operation}
                      maximum={lot.quantite_restante}
                      nom={ligne.nom}
                      detail={`Achat du ${formatDate(lot.date_operation)} à ${formatEuro(lot.prix_unitaire)}`}
                      className="mr-2 shrink-0"
                    />
                  )}
                </li>
              ))}
            </ul>
            <DialogFooter>
              {/* Un seul achat : on peut le modifier directement. Plusieurs : chaque ligne ci-dessus mène à son achat. */}
              {ligne.lots.length === 1 && ligne.lots[0].quantite_vendue === 0 && (
                <DeleteOperationButton
                  id={ligne.lots[0].id_operation}
                  description={`« ${ligne.nom} » : c'est définitif.`}
                  onDeleted={onClose}
                />
              )}
              {ligne.lots.length === 1 && (
                <LienPrepare
                  href={hrefAvec(`/operations/${ligne.lots[0].id_operation}/modifier`, {}, { retour })}
                  className={buttonVariants({ size: "lg" })}
                >
                  <PencilIcon />
                  Modifier
                </LienPrepare>
              )}
              <LienPrepare
                href={hrefAvec("/operations/nouvelle", {}, {
                  type: "vente",
                  flux: ligne.flux,
                  produit: ligne.id_produit,
                  nom: ligne.nom_libre,
                  gradation: ligne.id_gradation,
                  note: ligne.note_gradation,
                  label: ligne.label_gradation,
                  langue: ligne.langue,
                  serie: ligne.id_serie,
                  image: ligne.image_url,
                  stock: ligne.quantite,
                })}
                className={buttonVariants({ variant: "vente", size: "lg" })}
              >
                <ShoppingCartIcon />
                Vendre
              </LienPrepare>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
