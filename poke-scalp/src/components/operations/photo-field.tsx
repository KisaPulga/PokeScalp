"use client";

import { useCallback, useRef, useState, useSyncExternalStore, useTransition, type ChangeEvent } from "react";
import Image from "next/image";
import { CameraIcon, ImageIcon, Loader2Icon, SearchIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { ArticlePhoto } from "@/components/article-photo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { compresserPhoto } from "@/lib/compresser-photo";
import { type GenrePhoto, type PhotoCatalogue, filtrerPhotos } from "@/lib/photo";
import { usePhotoCatalogue } from "@/hooks/use-photo-catalogue";
import { deposerPhotoAction, photosSerieAction, supprimerPhotoAction } from "@/server/actions/photo.action";

// Écran d'ordinateur / tablette (sm) : le catalogue s'ouvre dans une fenêtre. Sur téléphone, il s'ouvre dans la
// page : Safari iOS ne fait pas défiler une grille dans une fenêtre par-dessus la page (le doigt fait défiler la
// page derrière), alors que la page elle-même défile toujours.
const GRAND_ECRAN = "(min-width: 640px)";
function useGrandEcran() {
  return useSyncExternalStore(
    (rappel) => {
      const media = window.matchMedia(GRAND_ECRAN);
      media.addEventListener("change", rappel);
      return () => media.removeEventListener("change", rappel);
    },
    () => window.matchMedia(GRAND_ECRAN).matches,
    () => false
  );
}

// Au-delà, on demande d'affiner la recherche (une extension peut compter plusieurs centaines de cartes).
const MAX_AFFICHEES = 400;

// Photo prise par l'utilisateur : compression, envoi dans son dossier privé, aperçu, retrait.
// Une photo envoyée pendant cette saisie puis remplacée ou retirée ne sert plus : elle est supprimée.
function usePhotoPerso(chemin: string | null, onChange: (chemin: string | null) => void, urlInitiale: string | null) {
  const [apercu, setApercu] = useState<string | null>(urlInitiale);
  const [envoi, startEnvoi] = useTransition();
  const fichierRef = useRef<HTMLInputElement>(null);
  const envoyees = useRef(new Set<string>());

  const retirer = () => {
    if (chemin && envoyees.current.delete(chemin)) void supprimerPhotoAction(chemin);
    onChange(null);
    setApercu(null);
  };

  const envoyer = (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    startEnvoi(async () => {
      let photo: Blob;
      try {
        photo = await compresserPhoto(fichier);
      } catch {
        toast.error("Cette photo ne peut pas être lue. Essaie avec une autre (JPEG ou PNG).");
        return;
      }
      const donnees = new FormData();
      donnees.append("photo", photo, photo.type === "image/webp" ? "photo.webp" : "photo.jpg");
      const res = await deposerPhotoAction(donnees);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      retirer();
      envoyees.current.add(res.data.chemin);
      onChange(res.data.chemin);
      setApercu(res.data.url);
    });
  };

  return {
    apercu: chemin ? apercu : null,
    envoi,
    retirer,
    // Sur téléphone : appareil photo ou galerie, au choix.
    input: <input ref={fichierRef} type="file" accept="image/*" hidden onChange={envoyer} />,
    choisirFichier: () => fichierRef.current?.click(),
  };
}

type Chargement = { cle: string } & ({ etat: "ok"; photos: PhotoCatalogue[] } | { etat: "erreur"; message: string });

// Photo de l'article, par ordre de priorité :
// 1. photoPerso : photo prise par l'utilisateur (depuis son téléphone), chemin dans son dossier privé ;
// 2. value : photo choisie dans le catalogue de l'extension (cartes, ou produits scellés) ; onChange reçoit
//    aussi la carte ou le produit choisi, pour remplir l'article ;
// 3. photoProduit : celle du produit.
// dos : pour l'achat d'une carte, une seconde photo de l'utilisateur (le dos de la carte).
export function PhotoField({
  value,
  onChange,
  photoPerso,
  onPhotoPersoChange,
  photoPersoUrl,
  photoProduit,
  idSerie,
  serieNom,
  genre,
  rechercheInitiale,
  disabled,
  dos,
  sansCatalogue = false,
}: {
  value: string | null;
  onChange: (url: string | null, photo?: PhotoCatalogue) => void;
  photoPerso: string | null;
  onPhotoPersoChange: (chemin: string | null) => void;
  // Lien d'affichage de la photo déjà enregistrée (modification).
  photoPersoUrl: string | null;
  photoProduit: string | null;
  idSerie: string;
  serieNom: string | null;
  genre: GenrePhoto;
  rechercheInitiale: string;
  disabled?: boolean;
  dos?: { chemin: string | null; onChange: (chemin: string | null) => void; urlInitiale: string | null };
  // Objet sans rapport avec Pokémon : seulement sa propre photo.
  sansCatalogue?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const grandEcran = useGrandEcran();
  const champRef = useRef<HTMLDivElement>(null);
  // Téléphone : à l'ouverture, la page descend jusqu'au catalogue.
  const versCatalogue = useCallback((el: HTMLElement | null) => el?.scrollIntoView({ block: "start" }), []);
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState<Chargement | null>(null);
  const [pending, startTransition] = useTransition();
  const perso = usePhotoPerso(photoPerso, onPhotoPersoChange, photoPersoUrl);

  const cle = `${idSerie}|${genre}`;
  const affichee = perso.apercu ?? value ?? photoProduit;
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

  // Une photo du catalogue remplace celle de l'utilisateur.
  const choisir = (url: string, photo: PhotoCatalogue) => {
    perso.retirer();
    onChange(url, photo);
    fermer();
  };

  // Téléphone : on revient au champ Photo.
  const fermer = () => {
    setOuvert(false);
    if (!grandEcran) champRef.current?.scrollIntoView({ block: "center" });
  };

  const trouvees = actuel?.etat === "ok" ? filtrerPhotos(actuel.photos, recherche) : [];
  const champRecherche = (
    <InputGroup className="h-11 shrink-0 bg-background md:h-10">
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label="Rechercher une photo"
        placeholder={genre === "carte" ? "Nom ou numéro de la carte" : "Ex. Elite Trainer Box, Bundle…"}
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
        // Sur téléphone, la recherche est dans le formulaire : Entrée ne doit pas l'envoyer.
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        maxLength={100}
      />
    </InputGroup>
  );
  const grille = (
    <>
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
              <PhotoChoix key={photo.id} photo={photo} choisie={value} onChoisir={choisir} />
            ))}
          </ul>
          {trouvees.length > MAX_AFFICHEES && (
            <p className="py-3 text-center text-xs text-muted-foreground">
              {trouvees.length - MAX_AFFICHEES} autres : affine ta recherche.
            </p>
          )}
        </>
      )}
    </>
  );
  const description = [serieNom, genre === "carte" ? "cartes de l'extension" : "produits scellés"].filter(Boolean).join(" · ");
  const libelle = photoPerso ? "Ta photo" : value ? "Photo du catalogue" : photoProduit ? "Photo du produit" : "Aucune photo";

  return (
    <Field ref={champRef}>
      <FieldLabel>{dos ? "Photos (facultatif)" : "Photo (facultatif)"}</FieldLabel>
      <div className="flex items-center gap-4">
        <Vignette envoi={perso.envoi} url={affichee} legende={dos ? "Avant" : undefined} />
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <p className="text-sm text-muted-foreground">{libelle}</p>
          <div className="flex flex-wrap gap-2">
            {perso.input}
            <Button type="button" variant="outline" onClick={perso.choisirFichier} disabled={disabled || perso.envoi}>
              <CameraIcon />
              {photoPerso ? "Changer ma photo" : "Ma photo"}
            </Button>
            {!sansCatalogue && (
              <Button type="button" variant="outline" onClick={ouvrir} disabled={disabled || perso.envoi || !idSerie}>
                <ImageIcon />
                Catalogue
              </Button>
            )}
            {(photoPerso || value) && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => (photoPerso ? perso.retirer() : onChange(null))}
                disabled={disabled || perso.envoi}
              >
                <XIcon />
                Retirer
              </Button>
            )}
          </div>
        </div>
      </div>
      {dos && <PhotoDos {...dos} disabled={disabled} />}
      {!idSerie && !sansCatalogue && (
        <FieldDescription>Prends ta propre photo, ou choisis la série pour voir les photos du catalogue.</FieldDescription>
      )}

      {/* Ordinateur : fenêtre. */}
      <Dialog open={ouvert && grandEcran} onOpenChange={(o) => (o ? setOuvert(true) : fermer())}>
        <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Choisir une photo</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {champRecherche}
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1">{grille}</div>
        </DialogContent>
      </Dialog>

      {/* Téléphone : dans la page, qui défile normalement. La recherche reste collée sous l'en-tête. */}
      {ouvert && !grandEcran && (
        <section ref={versCatalogue} aria-label="Choisir une photo" className="flex scroll-mt-16 flex-col gap-3 rounded-xl border border-border p-3">
          <div className="sticky top-14 z-10 -mx-3 -mt-3 flex flex-col gap-2 rounded-t-xl bg-background px-3 pt-3 pb-2 shadow-[0_1px_0_var(--border)]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">Choisir une photo</p>
                <p className="truncate text-xs text-muted-foreground">{description}</p>
              </div>
              <Button type="button" variant="outline" onClick={fermer}>
                <XIcon />
                Fermer
              </Button>
            </div>
            {champRecherche}
          </div>
          {grille}
        </section>
      )}
    </Field>
  );
}

// Une photo du catalogue (photo de secours TCGplayer si l'image TCGdex ne se charge pas).
function PhotoChoix({
  photo,
  choisie,
  onChoisir,
}: {
  photo: PhotoCatalogue;
  choisie: string | null;
  onChoisir: (url: string, photo: PhotoCatalogue) => void;
}) {
  const { url, onError } = usePhotoCatalogue(photo);
  if (!url) return null;
  return (
    <li>
      <button
        type="button"
        onClick={() => onChoisir(url, photo)}
        aria-pressed={url === choisie || photo.url === choisie}
        className="flex h-full w-full flex-col gap-1 rounded-lg p-1.5 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary/15 aria-pressed:ring-1 aria-pressed:ring-primary"
      >
        <span className="relative flex aspect-[3/4] items-center justify-center">
          <Image
            key={url}
            src={url}
            alt=""
            width={245}
            height={337}
            unoptimized
            loading="lazy"
            onError={onError}
            className="h-auto max-h-full w-auto max-w-full rounded-md object-contain"
          />
        </span>
        <span className="line-clamp-2 text-xs leading-tight">
          {photo.numero && <span className="text-muted-foreground">{photo.numero} · </span>}
          {photo.nom}
          {photo.sous_set && <span className="block text-muted-foreground">{photo.sous_set}</span>}
        </span>
      </button>
    </li>
  );
}

function Vignette({ envoi, url, legende }: { envoi: boolean; url: string | null; legende?: string }) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <div className="relative flex h-24 w-20 items-center justify-center rounded-lg bg-muted/40">
        {envoi ? (
          <Loader2Icon className="size-6 animate-spin text-muted-foreground" aria-label="Envoi de la photo" />
        ) : url ? (
          <ArticlePhoto url={url} className="items-center justify-center p-1" />
        ) : (
          <ImageIcon className="size-6 text-muted-foreground" aria-hidden />
        )}
      </div>
      {legende && <span className="text-xs text-muted-foreground">{legende}</span>}
    </div>
  );
}

// Dos de la carte : seulement une photo de l'utilisateur (le catalogue n'a que l'avant).
function PhotoDos({
  chemin,
  onChange,
  urlInitiale,
  disabled,
}: {
  chemin: string | null;
  onChange: (chemin: string | null) => void;
  urlInitiale: string | null;
  disabled?: boolean;
}) {
  const perso = usePhotoPerso(chemin, onChange, urlInitiale);
  return (
    <div className="flex items-center gap-4">
      <Vignette envoi={perso.envoi} url={perso.apercu} legende="Dos" />
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <p className="text-sm text-muted-foreground">{chemin ? "Ta photo du dos" : "Aucune photo du dos"}</p>
        <div className="flex flex-wrap gap-2">
          {perso.input}
          <Button type="button" variant="outline" onClick={perso.choisirFichier} disabled={disabled || perso.envoi}>
            <CameraIcon />
            {chemin ? "Changer" : "Photo du dos"}
          </Button>
          {chemin && (
            <Button type="button" variant="ghost" onClick={perso.retirer} disabled={disabled || perso.envoi}>
              <XIcon />
              Retirer
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
