"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { ImageIcon, SearchIcon, XIcon } from "lucide-react";
import { ArticlePhoto } from "@/components/article-photo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { type GenrePhoto, type PhotoCatalogue, filtrerPhotos } from "@/lib/photo";
import { photosSerieAction } from "@/server/actions/photo.action";

// Au-delà, on demande d'affiner la recherche (une extension peut compter plusieurs centaines de cartes).
const MAX_AFFICHEES = 120;

type Chargement = { cle: string } & ({ etat: "ok"; photos: PhotoCatalogue[] } | { etat: "erreur"; message: string });

// Photo de l'article : choisie dans le catalogue de l'extension (cartes, ou produits scellés),
// sinon celle du produit. value : URL choisie (null = celle du produit).
export function PhotoField({
  value,
  onChange,
  photoProduit,
  idSerie,
  serieNom,
  genre,
  rechercheInitiale,
  disabled,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  photoProduit: string | null;
  idSerie: string;
  serieNom: string | null;
  genre: GenrePhoto;
  rechercheInitiale: string;
  disabled?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState<Chargement | null>(null);
  const [pending, startTransition] = useTransition();

  const cle = `${idSerie}|${genre}`;
  const affichee = value ?? photoProduit;
  const actuel = chargement?.cle === cle ? chargement : null;

  const ouvrir = () => {
    setRecherche(rechercheInitiale);
    setOuvert(true);
    if (actuel?.etat === "ok") return;
    startTransition(async () => {
      const res = await photosSerieAction({ id_serie: idSerie, genre });
      setChargement(res.ok ? { cle, etat: "ok", photos: res.data } : { cle, etat: "erreur", message: res.error });
    });
  };

  const choisir = (url: string) => {
    onChange(url);
    setOuvert(false);
  };

  const trouvees = actuel?.etat === "ok" ? filtrerPhotos(actuel.photos, recherche) : [];

  return (
    <Field>
      <FieldLabel>Photo (facultatif)</FieldLabel>
      <div className="flex items-center gap-4">
        <div className="relative flex h-24 w-20 shrink-0 items-center justify-center rounded-lg bg-muted/40">
          {affichee ? (
            <ArticlePhoto url={affichee} className="items-center justify-center p-1" />
          ) : (
            <ImageIcon className="size-6 text-muted-foreground" aria-hidden />
          )}
        </div>
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <p className="text-sm text-muted-foreground">
            {value ? "Photo choisie" : photoProduit ? "Photo du produit" : "Aucune photo"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={ouvrir} disabled={disabled || !idSerie}>
              <ImageIcon />
              {affichee ? "Changer" : "Choisir une photo"}
            </Button>
            {value && (
              <Button type="button" variant="ghost" onClick={() => onChange(null)} disabled={disabled}>
                <XIcon />
                Retirer
              </Button>
            )}
          </div>
        </div>
      </div>
      {!idSerie && <FieldDescription>Choisis d&apos;abord la série pour voir ses photos.</FieldDescription>}

      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Choisir une photo</DialogTitle>
            <DialogDescription>
              {[serieNom, genre === "carte" ? "cartes de l'extension" : "produits scellés"].filter(Boolean).join(" · ")}
            </DialogDescription>
          </DialogHeader>
          <InputGroup className="h-11 shrink-0 md:h-10">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Rechercher une photo"
              placeholder={genre === "carte" ? "Nom ou numéro de la carte" : "Ex. Elite Trainer Box, Bundle…"}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              maxLength={100}
            />
          </InputGroup>

          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            {pending || !actuel ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="aspect-[3/4] rounded-lg" />
                ))}
              </div>
            ) : actuel.etat === "erreur" ? (
              <p className="py-6 text-center text-sm text-destructive">{actuel.message}</p>
            ) : trouvees.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {actuel.photos.length === 0
                  ? "Pas de photo disponible pour cette extension."
                  : "Aucune photo ne correspond à ta recherche."}
              </p>
            ) : (
              <>
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {trouvees.slice(0, MAX_AFFICHEES).map((photo) => (
                    <li key={photo.id}>
                      <button
                        type="button"
                        onClick={() => choisir(photo.url)}
                        aria-pressed={photo.url === value}
                        className="flex h-full w-full flex-col gap-1 rounded-lg p-1.5 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary/15 aria-pressed:ring-1 aria-pressed:ring-primary"
                      >
                        <span className="relative flex aspect-[3/4] items-center justify-center">
                          <Image
                            src={photo.url}
                            alt=""
                            width={245}
                            height={337}
                            unoptimized
                            loading="lazy"
                            className="h-auto max-h-full w-auto max-w-full rounded-md object-contain"
                          />
                        </span>
                        <span className="line-clamp-2 text-xs leading-tight">
                          {photo.numero && <span className="text-muted-foreground">{photo.numero} · </span>}
                          {photo.nom}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {trouvees.length > MAX_AFFICHEES && (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    {trouvees.length - MAX_AFFICHEES} autres : affine ta recherche.
                  </p>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Field>
  );
}
