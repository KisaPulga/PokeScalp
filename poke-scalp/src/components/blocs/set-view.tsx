"use client";

import { type CSSProperties, memo, useDeferredValue, useMemo, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader2Icon, MinusIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { SetCompletButton } from "@/components/blocs/set-complet-button";
import { StockDetailDialog } from "@/components/stock/stock-detail-dialog";
import { SegmentedControl } from "@/components/segmented";
import { usePhotoCatalogue } from "@/hooks/use-photo-catalogue";
import { type PhotoCatalogue, filtrerPhotos, nomDeCarte } from "@/lib/photo";
import { couleurCote, estTendance, prixCarteDuSet } from "@/lib/cote";
import { type CarteDuSet, estAjoutSimple, etatDuSet } from "@/lib/set";
import { formatDate, formatEuro } from "@/lib/format";
import { libelleGradation } from "@/lib/gradation";
import { LANGUE_LABEL } from "@/lib/langue";
import { grouperStock, type LigneStock, type LotStock } from "@/lib/stock";
import { FLUX_LABEL, SOURCE_BOOSTER } from "@/lib/labels";
import { hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";
import { completerSetAction, deleteOperationAction } from "@/server/actions/operation.action";

type Filtre = "toutes" | "possedees" | "manquantes";
const FILTRES = [
  { value: "toutes", label: "Toutes" },
  { value: "possedees", label: "En stock" },
  { value: "manquantes", label: "Manquantes" },
] as const satisfies readonly { value: Filtre; label: string }[];

type Groupe = { cartes: CarteDuSet<LotStock>[]; total: number; possedees: number };

// Cartes dessinées tout de suite en arrivant (de quoi remplir l'écran) ; les autres suivent, sans bloquer la page.
const PREMIERES_CARTES = 18;

function premieresCartes(groupes: [string, Groupe][]): [string, Groupe][] {
  let place = PREMIERES_CARTES;
  return groupes.flatMap(([nom, groupe]) => {
    const cartes = groupe.cartes.slice(0, Math.max(0, place));
    place -= cartes.length;
    return cartes.length > 0 ? [[nom, { ...groupe, cartes }] as [string, Groupe]] : [];
  });
}

const nbCartes = (groupes: [string, Groupe][]) => groupes.reduce((n, [, g]) => n + g.cartes.length, 0);

// Toutes les cartes de l'extension : en gris celles qu'on n'a pas, en couleur celles en stock (Scalp ou Collection).
// Le bouton « + » d'une carte mène au formulaire d'ajout, pré-rempli avec son nom, sa série et sa photo
// (on y saisit le prix et la date, ou on indique qu'elle sort d'un booster).
// Le bouton « − » d'une carte en stock la retire du set ; toucher la carte ouvre son détail (prix, achats, vente).
export function SetView({ cartes, lots, idSerie }: { cartes: PhotoCatalogue[]; lots: LotStock[]; idSerie: string }) {
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<Filtre>("toutes");
  // Carte achetée qu'on veut retirer : son achat s'ouvre à part.
  const [achetee, setAchetee] = useState<CarteDuSet<LotStock> | null>(null);
  // Carte dont le détail est ouvert : son identifiant, pour suivre le stock à jour (après une vente, une suppression...).
  const [detailId, setDetailId] = useState<string | null>(null);
  const etat = useMemo(() => etatDuSet(cartes, lots), [cartes, lots]);
  const manquantes = useMemo(() => etat.cartes.filter((c) => c.quantite === 0).map((c) => c.id), [etat]);
  const visibles = useMemo(() => {
    const trouvees = new Set(filtrerPhotos(etat.cartes, recherche).map((c) => c.id));
    return etat.cartes.filter(
      (c) =>
        trouvees.has(c.id) &&
        (filtre === "toutes" || (filtre === "possedees" ? c.quantite > 0 : c.quantite === 0))
    );
  }, [etat, recherche, filtre]);
  // Cartes principales d'abord, puis chaque sous-set sous son titre, avec sa progression.
  const groupes = useMemo(() => {
    const parSousSet = new Map<string, Groupe>();
    const montrees = new Set(visibles);
    for (const c of etat.cartes) {
      const groupe = parSousSet.get(c.sous_set ?? "") ?? { cartes: [], total: 0, possedees: 0 };
      groupe.total++;
      if (c.quantite > 0) groupe.possedees++;
      if (montrees.has(c)) groupe.cartes.push(c);
      parSousSet.set(c.sous_set ?? "", groupe);
    }
    return [...parSousSet].filter(([, g]) => g.cartes.length > 0);
  }, [etat, visibles]);
  // En arrivant : les premières cartes, puis toutes. Ensuite, un filtre ou une recherche répond tout de suite et la liste suit.
  const debut = useMemo(() => premieresCartes(groupes), [groupes]);
  const affiches = useDeferredValue(groupes, debut);
  // Place des cartes qui arrivent : un retour en arrière retrouve sa position dans la page.
  const reste = affiches === debut ? nbCartes(groupes) - nbCartes(debut) : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
        <Progression libelle="Cartes du set en stock" possedees={etat.possedees} total={cartes.length} />
        <SetCompletButton idSerie={idSerie} manquantes={manquantes} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <SegmentedControl label="Cartes affichées" options={FILTRES} value={filtre} onChange={setFiltre} />
        <InputGroup className="h-11 md:h-10">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Rechercher une carte du set"
            placeholder="Nom ou numéro de la carte"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            maxLength={100}
          />
          {recherche && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Effacer la recherche" onClick={() => setRecherche("")}>
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </div>

      {visibles.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Aucune carte ne correspond.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {affiches.map(([sousSet, groupe]) => (
            <section key={sousSet} aria-label={sousSet || "Cartes de l'extension"} className="flex flex-col gap-3">
              {sousSet && (
                <Progression libelle={sousSet} possedees={groupe.possedees} total={groupe.total} petite />
              )}
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
                {groupe.cartes.map((carte) => (
                  <CarteSet key={carte.id} carte={carte} idSerie={idSerie} onAchetee={setAchetee} onDetail={setDetailId} />
                ))}
              </ul>
            </section>
          ))}
          {reste > 0 && (
            <div
              aria-hidden
              style={{ "--reste": reste } as CSSProperties}
              className="h-[calc(var(--reste)*64px)] sm:h-[calc(var(--reste)*58px)] lg:h-[calc(var(--reste)*42px)]"
            />
          )}
        </div>
      )}
      <DetailCarte
        carte={etat.cartes.find((c) => c.id === detailId) ?? null}
        idSerie={idSerie}
        onClose={() => setDetailId(null)}
      />
      <AchatDialog carte={achetee} idSerie={idSerie} onClose={() => setAchetee(null)} />
    </div>
  );
}

function Progression({
  libelle,
  possedees,
  total,
  petite = false,
}: {
  libelle: string;
  possedees: number;
  total: number;
  petite?: boolean;
}) {
  const pourcentage = total ? Math.round((possedees / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-baseline justify-between gap-2">
        <span className={cn(petite ? "text-sm font-semibold" : "text-sm", "text-muted-foreground")}>{libelle}</span>
        <span className={cn(petite ? "text-sm" : "text-lg", "font-semibold tabular-nums")}>
          {possedees} / {total}
          <span className="ml-2 text-sm font-normal text-muted-foreground">{pourcentage} %</span>
        </span>
      </p>
      <div
        className={cn("overflow-hidden rounded-full bg-muted", petite ? "h-1.5" : "h-2.5")}
        role="progressbar"
        aria-valuenow={pourcentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${libelle} : ${possedees} sur ${total}`}
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pourcentage}%` }} />
      </div>
    </div>
  );
}

// Ce qui distingue une version de la carte d'une autre : flux, langue (sauf français), gradation.
const versionDe = (ligne: LigneStock) =>
  [FLUX_LABEL[ligne.flux], ligne.langue !== "fr" && LANGUE_LABEL[ligne.langue], libelleGradation(ligne)].filter(Boolean).join(" · ");

// Détail d'une carte du set, comme dans le stock. Elle peut y être en plusieurs versions (Scalp et Collection, gradée,
// autre langue) : on choisit alors laquelle regarder.
function DetailCarte({ carte, idSerie, onClose }: { carte: CarteDuSet<LotStock> | null; idSerie: string; onClose: () => void }) {
  const [version, setVersion] = useState<string | null>(null);
  // Les cartes gardées seulement pour le Set ont aussi leur détail ici.
  const { lignes } = grouperStock((carte?.lots ?? []).map((l) => ({ ...l, afficher: true })));
  const ligne = lignes.find((l) => l.cle === version) ?? lignes[0] ?? null;
  return (
    <StockDetailDialog
      ligne={ligne}
      onClose={onClose}
      retour={`/blocs/${idSerie}?flux=set`}
      choix={
        lignes.length > 1 && (
          <div role="group" aria-label="Version de la carte" className="flex flex-wrap gap-2">
            {lignes.map((l) => (
              <Button
                key={l.cle}
                size="sm"
                variant={l === ligne ? "default" : "outline"}
                aria-pressed={l === ligne}
                onClick={() => setVersion(l.cle)}
              >
                {versionDe(l)}
                {/* Même version saisie sous deux noms : le nom les distingue. */}
                {lignes.some((x) => x !== l && versionDe(x) === versionDe(l)) && ` · ${l.nom}`}
              </Button>
            ))}
          </div>
        )
      }
    />
  );
}

// Carte qui vient d'un vrai achat (prix payé, plusieurs articles, photo...) : on ne le supprime pas d'ici.
function AchatDialog({ carte, idSerie, onClose }: { carte: CarteDuSet<LotStock> | null; idSerie: string; onClose: () => void }) {
  const achat = carte?.lots[0];
  return (
    <AlertDialog open={carte !== null} onOpenChange={(o) => !o && onClose()}>
      {carte && achat && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer {nomDeCarte(carte)} ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette carte vient d&apos;un achat du {formatDate(achat.date_operation)} à {formatEuro(achat.prix_unitaire)}.
              Ouvre cet achat pour le modifier ou le supprimer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <Link
              href={hrefAvec(`/operations/${achat.id_operation}`, {}, { retour: `/blocs/${idSerie}?flux=set` })}
              className={buttonVariants()}
            >
              Voir l&apos;achat
            </Link>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}

// Prix du marché d'une carte possédée : vert au-dessus du prix payé, rouge en dessous, gris à égalité ou sans prix.
function BadgePrix({ lots }: { lots: LotStock[] }) {
  const prix = prixCarteDuSet(lots);
  return (
    <span
      className={cn(
        "rounded-full border border-border bg-background/90 px-1.5 text-[11px] leading-4 font-semibold tabular-nums shadow-md",
        prix ? couleurCote(prix.marche, prix.achat) : "text-muted-foreground"
      )}
    >
      <span className="sr-only">{prix ? "Prix du marché : " : "Pas encore de prix"}</span>
      {prix ? `${estTendance(lots) ? "≈ " : ""}${formatEuro(prix.marche)}` : <span aria-hidden>— €</span>}
    </span>
  );
}

const CarteSet = memo(function CarteSet({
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
                <span className="rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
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
          className={cn(buttonVariants({ size: "icon" }), "absolute right-1 bottom-1 rounded-full shadow-md")}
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
