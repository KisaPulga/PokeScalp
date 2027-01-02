"use client";

import { type CSSProperties, useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { SearchIcon, XIcon } from "lucide-react";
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
import { CarteSet } from "@/components/blocs/carte-set";
import { SymboleRarete } from "@/components/blocs/symbole-rarete";
import { SetCompletButton } from "@/components/blocs/set-complet-button";
import { StockDetailDialog } from "@/components/stock/stock-detail-dialog";
import { SegmentedControl } from "@/components/segmented";
import { ToggleChips } from "@/components/toggle-chips";
import { useEtatGarde } from "@/hooks/use-etat-garde";
import { type PhotoCatalogue, filtrerPhotos, nomDeCarte } from "@/lib/photo";
import { rareteDe, raretesPresentes } from "@/lib/rarete";
import { type CarteDuSet, etatDuSet } from "@/lib/set";
import { formatDate, formatEuro } from "@/lib/format";
import { libelleGradation } from "@/lib/gradation";
import { LANGUE_LABEL } from "@/lib/langue";
import { grouperStock, type LigneStock, type LotStock } from "@/lib/stock";
import { FLUX_LABEL } from "@/lib/labels";
import { hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";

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
  const [recherche, setRecherche] = useEtatGarde(`set:${idSerie}:recherche`, "");
  const [filtre, setFiltre] = useEtatGarde<Filtre>(`set:${idSerie}:filtre`, "toutes");
  // Aucun choix : toutes les raretés sont affichées.
  const [raretesChoisies, setRaretesChoisies] = useEtatGarde<string[]>(`set:${idSerie}:raretes`, []);
  const raretes = useMemo(() => raretesPresentes(cartes), [cartes]);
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
        (raretesChoisies.length === 0 || raretesChoisies.includes(rareteDe(c))) &&
        (filtre === "toutes" || (filtre === "possedees" ? c.quantite > 0 : c.quantite === 0))
    );
  }, [etat, recherche, filtre, raretesChoisies]);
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

      {raretes.length > 0 && (
        <ToggleChips
          label="Raretés"
          options={raretes}
          symbole={(r) => <SymboleRarete rarete={r} />}
          actifs={(r) => raretesChoisies.includes(r)}
          onToggle={(r) => setRaretesChoisies((choix) => (choix.includes(r) ? choix.filter((x) => x !== r) : [...choix, r]))}
        />
      )}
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
        <p className="min-h-dvh py-8 text-center text-sm text-muted-foreground">Aucune carte ne correspond.</p>
      ) : (
        // Peu de cartes : la page garde de la hauteur, sinon elle remonterait et les boutons bougeraient sous le doigt.
        <div className={cn("flex flex-col gap-6", visibles.length < cartes.length && "min-h-dvh")}>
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
              Achetée le {formatDate(achat.date_operation)} à {formatEuro(achat.prix_unitaire)}. Pour la retirer, modifie ou supprime cet achat.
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
