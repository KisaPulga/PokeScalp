"use client";

import { memo, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader2Icon, MinusIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { usePhotoCatalogue } from "@/hooks/use-photo-catalogue";
import { couleurCote, estTendance, prixCarteDuSet } from "@/lib/cote";
import { formatEuro } from "@/lib/format";
import { SOURCE_BOOSTER } from "@/lib/labels";
import { nomDeCarte } from "@/lib/photo";
import { type CarteDuSet, estAjoutSimple } from "@/lib/set";
import type { LotStock } from "@/lib/stock";
import { hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";
import { completerSetAction, deleteOperationAction } from "@/server/actions/operation.action";

// Prix du marché d'une carte possédée : vert au-dessus du prix payé, rouge en dessous, orange si ça
// dépend de l'exemplaire, gris à égalité ou sans prix.
function BadgePrix({ lots }: { lots: LotStock[] }) {
  const prix = prixCarteDuSet(lots);
  return (
    <span
      className={cn(
        "rounded-full border border-border bg-background/90 px-1.5 text-[11px] leading-4 font-semibold tabular-nums shadow-md",
        prix ? couleurCote(prix.marche, prix.achat, prix.mitige) : "text-muted-foreground"
      )}
    >
      <span className="sr-only">{prix ? "Prix du marché : " : "Pas encore de prix"}</span>
      {prix ? `${estTendance(lots) ? "≈ " : ""}${formatEuro(prix.marche)}` : <span aria-hidden>— €</span>}
    </span>
  );
}

// Une carte de l'onglet Set (aussi montrée en exemple dans le guide).
export const CarteSet = memo(function CarteSet({
  carte,
  idSerie,
  onAchetee,
  onDetail,
}: {
  carte: CarteDuSet<LotStock>;
  idSerie: string;
  onAchetee: (carte: CarteDuSet<LotStock>) => void;
  onDetail: (id: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const possedee = carte.quantite > 0;
  const titre = `${carte.nom}${carte.numero ? ` n° ${carte.numero}` : ""}`;
  const photo = usePhotoCatalogue(carte);

  const retirer = () => {
    const ajout = carte.lots.find(estAjoutSimple);
    if (!ajout) return onAchetee(carte);
    startTransition(async () => {
      const result = await deleteOperationAction(ajout.id_operation);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${nomDeCarte(carte)} retirée du set`, {
        // Remet la carte comme avant : à 0 €, seulement dans le set.
        action: carte.quantite === 1 && {
          label: "Annuler",
          onClick: async () => {
            const remise = await completerSetAction({ id_serie: idSerie, cartes: [carte.id] });
            if (!remise.ok) toast.error(remise.error);
          },
        },
      });
    });
  };
  return (
    <li className="flex flex-col gap-1 p-1">
      <span className="relative flex aspect-[245/337] items-center justify-center">
        {/* Le cadre suit la carte, même en paysage : le badge reste posé dessus. */}
        <span className={cn("relative w-full", !photo.url && "h-full")}>
          {photo.url ? (
            <Image
              key={photo.url}
              src={photo.url}
              alt={`${titre} : ${possedee ? `${carte.quantite} en stock` : "manquante"}`}
              width={245}
              height={337}
              unoptimized
              loading="lazy"
              onError={photo.onError}
              className={cn(
                "h-auto w-full rounded-[4%] transition duration-200",
                possedee ? "drop-shadow-md" : "opacity-40 grayscale"
              )}
            />
          ) : (
            <span className="flex size-full items-center justify-center rounded-[4%] border border-dashed border-border p-2 text-center text-xs text-muted-foreground">
              {titre}
            </span>
          )}
          {possedee && (
            <button
              type="button"
              onClick={() => onDetail(carte.id)}
              aria-label={`Voir ${titre}`}
              className="absolute inset-0 cursor-pointer rounded-[4%] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          )}
          {possedee && (
            // Le nombre d'exemplaires passe sous le prix s'il manque de place.
            <span className="pointer-events-none absolute inset-x-1 top-1 flex flex-wrap items-start justify-between gap-1">
              <BadgePrix lots={carte.lots} />
              {carte.quantite > 1 && (
                <span className="rounded-full fond-or px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                  ×{carte.quantite}
                </span>
              )}
            </span>
          )}
        </span>
        <Link
          href={hrefAvec("/operations/nouvelle", {}, {
            type: "achat",
            flux: "collection",
            carte: 1,
            nom: nomDeCarte(carte),
            serie: idSerie,
            image: photo.url ?? undefined,
            // Ajout rapide : carte ouverte d'un booster (prix 0), modifiable dans le formulaire.
            prix: 0,
            source: SOURCE_BOOSTER,
            // Après l'enregistrement : retour à l'onglet Set de l'extension.
            retour: `/blocs/${idSerie}?flux=set`,
          })}
          aria-label={`Ajouter ${titre}`}
          className={cn(buttonVariants({ variant: "or", size: "icon" }), "absolute right-1 bottom-1 rounded-full shadow-md")}
        >
          <PlusIcon />
        </Link>
        {possedee && (
          <Button
            size="icon"
            variant="secondary"
            onClick={retirer}
            disabled={pending}
            aria-label={`Retirer ${titre}`}
            className="absolute bottom-1 left-1 rounded-full border-border shadow-md"
          >
            {pending ? <Loader2Icon className="animate-spin" /> : <MinusIcon />}
          </Button>
        )}
      </span>
      <span className={cn("truncate text-xs", possedee ? "text-foreground" : "text-muted-foreground")}>
        {carte.numero && <span className="tabular-nums">{carte.numero} · </span>}
        {carte.nom}
      </span>
    </li>
  );
});
