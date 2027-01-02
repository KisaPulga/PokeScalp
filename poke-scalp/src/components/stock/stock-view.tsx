"use client";

import { type CSSProperties, type ReactNode, memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon, EyeIcon, EyeOffIcon, PackageIcon, PackageOpenIcon, RocketIcon, SearchIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SegmentedControl } from "@/components/segmented";
import { StatCard } from "@/components/stat-card";
import { ToggleChips } from "@/components/toggle-chips";
import { useEtatGarde } from "@/hooks/use-etat-garde";
import { formatEuro, pluriel } from "@/lib/format";
import { TYPE_RANDOM, optionsFlux } from "@/lib/labels";
import {
  type FluxFiltre,
  type LigneStock,
  type LotStock,
  filtrerLots,
  grouperStock,
  lotsNonAffiches,
  recapOuverts,
  trierLignes,
  typesPresents,
} from "@/lib/stock";
import { atteintsDAbord, lignesVisees } from "@/lib/prix-vise";
import type { InfosManquantes } from "@/lib/info-manquante";
import { type Selection, basculer } from "@/lib/selection";
import { hrefAvec } from "@/lib/url";
import { SetView } from "@/components/blocs/set-view";
import type { PhotoCatalogue } from "@/lib/photo";
import type { SelectOption } from "@/components/forms/select-field";
import { MAX_SELECTION } from "@/schemas/operation.schema";
import { SelectionStock } from "./selection/selection-stock";
import { OuvertsDialog } from "./ouverts-dialog";
import { LigneTuile } from "./ligne-tuile";
import { StockDetailDialog } from "./stock-detail-dialog";
import { TriStockMenu, useTriStock } from "./tri-stock-menu";

// Page d'une extension : un onglet de plus, « Set », avec toutes ses cartes.
export type OngletStock = FluxFiltre | "set";
const OPTIONS_AVEC_SET: { value: OngletStock; label: string }[] = [
  ...optionsFlux(false, "Tout"),
  { value: "set", label: "Set" },
];

// Tuiles dessinées tout de suite en arrivant (de quoi remplir l'écran) ; les autres suivent, sans bloquer la page.
const PREMIERES_TUILES = 12;

// Le stock entier est chargé une fois : changer de flux, de type ou chercher est instantané.
// chemin : page qui affiche le stock (le flux choisi y est gardé dans l'adresse).
// set : cartes de l'extension (page d'une extension), affichées dans l'onglet « Set ». Le reste est comme la page Stock.
export function StockView({
  lots,
  infos,
  sources,
  fluxInitial,
  randomActif = false,
  chemin = "/stock",
  set,
  ouvertsInitial = false,
  viseInitial = false,
}: {
  lots: LotStock[];
  // Articles auxquels il manque une info pour chercher leur prix (arrive après la page).
  infos: Promise<InfosManquantes>;
  // Sources proposées pour une vente groupée (arrivent après la page).
  sources: Promise<SelectOption[]>;
  fluxInitial: OngletStock;
  // Onglet Random (option du profil).
  randomActif?: boolean;
  chemin?: string;
  // Arrivée depuis la carte « Ouvert » du dashboard : la liste des articles ouverts est déjà affichée.
  ouvertsInitial?: boolean;
  // Arrivée depuis l'accueil : seulement les articles qui ont un prix visé.
  viseInitial?: boolean;
  set?: { idSerie: string; cartes: PhotoCatalogue[] };
}) {
  const avecSet = set !== undefined && set.cartes.length > 0;
  const [onglet, setOnglet] = useState<OngletStock>(fluxInitial === "set" && !avecSet ? "tout" : fluxInitial);
  const flux: FluxFiltre = onglet === "set" ? "tout" : onglet;
  // Aucun choix : tous les types sont affichés.
  const [typesChoisis, setTypesChoisis] = useEtatGarde<string[]>(`${chemin}:types`, []);
  const [recherche, setRecherche] = useEtatGarde(`${chemin}:recherche`, "");
  // Clé de la ligne affichée : la fenêtre suit le stock à jour (après une ouverture, une vente...).
  const [detailCle, setDetailCle] = useState<string | null>(null);
  const [voirOuverts, setVoirOuverts] = useState(ouvertsInitial);
  const [viseActif, setViseActif] = useEtatGarde(`${chemin}:vise`, viseInitial);
  const [voirNonAffichees, setVoirNonAffichees] = useEtatGarde(`${chemin}:non-affichees`, false);
  const [tri, setTri] = useTriStock();
  // Articles choisis (null : on ne sélectionne pas). Gardés en changeant de filtre ou de recherche.
  const [selection, setSelection] = useState<Selection | null>(null);

  const types = useMemo(() => typesPresents(lots), [lots]);
  // Onglet Random : un seul type, donc pas de boutons de types.
  const typesProposes = useMemo(
    () => (flux === "random" ? [] : flux === "tout" ? types : types.filter((t) => t !== TYPE_RANDOM)),
    [types, flux]
  );
  // Prix visés : le bouton n'existe que s'il y en a. Les cartes gardées seulement dans le Set y sont aussi.
  // Tous types confondus : le bouton reste là même si on choisit un autre type.
  const visees = useMemo(
    () => lignesVisees(filtrerLots(lots, { flux, types: [], recherche })),
    [lots, flux, recherche]
  );
  const typesVises = useMemo(() => new Set(visees.map((l) => l.type_libelle)), [visees]);
  const seulementVises = viseActif && visees.length > 0;
  // Un choix qui n'est plus proposé (autre flux, dernier article vendu, aucun prix visé) ne filtre plus rien.
  const typesFiltres = useMemo(
    () => typesChoisis.filter((t) => typesProposes.includes(t) && (!seulementVises || typesVises.has(t))),
    [typesChoisis, typesProposes, seulementVises, typesVises]
  );
  const visibles = useMemo(
    () => filtrerLots(lots, { flux, types: typesFiltres, recherche }),
    [lots, flux, typesFiltres, recherche]
  );
  // Cartes gardées seulement pour le Set : une case les affiche à la place du stock. Elle reste là pendant une recherche
  // sans résultat, pour pouvoir revenir au stock.
  const nonAffichees = useMemo(() => lotsNonAffiches(visibles), [visibles]);
  const aNonAffichees = useMemo(
    () => lotsNonAffiches(filtrerLots(lots, { flux, types: [], recherche: "" })).length > 0,
    [lots, flux]
  );
  const seulementNonAffichees = voirNonAffichees && aNonAffichees && !seulementVises;
  const groupe = useMemo(() => {
    if (seulementVises) return grouperStock(lignesVisees(visibles).flatMap((l) => l.lots));
    return grouperStock(seulementNonAffichees ? nonAffichees : visibles);
  }, [visibles, seulementVises, seulementNonAffichees, nonAffichees]);
  const { quantite, valeur } = groupe;
  const lignes = useMemo(() => {
    const triees = trierLignes(groupe.lignes, tri);
    return seulementVises ? atteintsDAbord(triees) : triees;
  }, [groupe, tri, seulementVises]);
  const ouverts = useMemo(() => recapOuverts(visibles), [visibles]);
  const detail = lignes.find((l) => l.cle === detailCle) ?? null;
  const avecFlux = flux === "tout";
  const liste = useMemo(() => ({ tuiles: lignes, avecFlux, avecReste: seulementVises }), [lignes, avecFlux, seulementVises]);

  const changerFlux = (value: OngletStock) => {
    setOnglet(value);
    // Garde le flux dans l'adresse (retour arrière, lien depuis le dashboard) sans recharger la page.
    window.history.replaceState(null, "", hrefAvec(chemin, {}, { flux: value }, { flux: "tout" }));
  };
  const basculerVises = () => {
    // Le choix de types est remis à zéro : la liste montre tous les prix visés.
    if (!seulementVises) setTypesChoisis([]);
    setViseActif(!seulementVises);
  };
  const basculerNonAffichees = () => {
    // Le choix de types est remis à zéro : ce ne sont que des cartes.
    if (!seulementNonAffichees) setTypesChoisis([]);
    setVoirNonAffichees(!seulementNonAffichees);
  };
  const basculerType = (type: string) =>
    setTypesChoisis((c) => (c.includes(type) ? c.filter((t) => t !== type) : [...c, type]));

  // Toucher une tuile : la choisir pendant une sélection, sinon ouvrir son détail.
  const toucher = (ligne: LigneStock) => {
    if (!selection) {
      setDetailCle(ligne.cle);
      return;
    }
    if (selection.size >= MAX_SELECTION && !selection.has(ligne.cle)) {
      toast.error(`${MAX_SELECTION} articles maximum à la fois`);
      return;
    }
    setSelection(basculer(selection, ligne));
  };
  // Fonction qui ne change jamais : toucher une tuile ne redessine pas toutes les autres.
  const dernierToucher = useRef(toucher);
  useEffect(() => {
    dernierToucher.current = toucher;
  });
  const onToucher = useCallback((ligne: LigneStock) => dernierToucher.current(ligne), []);

  const onglets = avecSet ? (
    <SegmentedControl label="Flux" options={OPTIONS_AVEC_SET} value={onglet} onChange={changerFlux} />
  ) : (
    <SegmentedControl label="Flux" options={optionsFlux(randomActif, "Tout")} value={flux} onChange={changerFlux} />
  );

  // Page d'une extension : le titre principal est celui de l'extension.
  const entete = (actions?: ReactNode) => <PageHeader title="Stock" niveau={set ? "h2" : "h1"} actions={actions} />;

  if (onglet === "set" && set) {
    return (
      <>
        {entete()}
        <div className="flex flex-col gap-4">
          {onglets}
          <SetView cartes={set.cartes} lots={lots} idSerie={set.idSerie} />
        </div>
      </>
    );
  }

  if (lots.length === 0) {
    return (
      <>
        {entete()}
        <div className="flex flex-col gap-4">
          {avecSet && onglets}
          <EmptyState icon={PackageIcon} title="Aucun article en stock" />
        </div>
      </>
    );
  }

  const caseNonAffichees = !seulementVises && (seulementNonAffichees || nonAffichees.length > 0);
  const caseOuverts = ouverts.quantite > 0 && !seulementVises && !seulementNonAffichees;
  const rien = lignes.length === 0 && !caseOuverts && !caseNonAffichees;
  const retour = hrefAvec(chemin, {}, { flux: onglet }, { flux: "tout" });

  // -my-1 : le bouton ne pousse pas la page en arrivant.
  const selectionner = (lignes.length > 0 || selection) && (
    <Button type="button" variant="outline" size="lg" className="-my-1 shrink-0" onClick={() => setSelection(selection ? null : new Map())}>
      {selection ? <XIcon /> : <CheckIcon />}
      {selection ? "Annuler" : "Sélectionner"}
    </Button>
  );

  return (
    <>
      {entete(selectionner)}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          {onglets}
          {(flux !== "random" || visees.length > 0) && (
            <div className="flex items-center gap-3">
              {flux !== "random" && (
                <div className="min-w-0 flex-1">
                  <ToggleChips
                    label="Types d'article"
                    options={typesProposes}
                    actifs={(t) => typesFiltres.includes(t)}
                    indisponibles={(t) => seulementVises && !typesVises.has(t)}
                    onToggle={basculerType}
                  />
                </div>
              )}
              {visees.length > 0 && (
                <button
                  type="button"
                  aria-pressed={seulementVises}
                  aria-label={pluriel(visees.length, "prix visé", "prix visés")}
                  onClick={basculerVises}
                  className="ml-auto flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-primary/60 px-3 text-sm font-medium whitespace-nowrap text-primary transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  <RocketIcon aria-hidden className="size-4" />
                  {visees.length}
                  <span className="hidden sm:inline">{visees.length > 1 ? "prix visés" : "prix visé"}</span>
                </button>
              )}
            </div>
          )}
          <div className="flex gap-2">
            <InputGroup className="h-11 md:h-10">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                aria-label="Rechercher dans le stock"
                placeholder={flux === "random" ? "Rechercher un objet" : "Produit, carte ou série"}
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
            <TriStockMenu tri={tri} onChange={setTri} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {/* Cartes non affichées : presque toutes tirées de boosters, donc avec leur prix calculé (sinon, 0 €). */}
          <StatCard
            label="Valeur du stock"
            value={formatEuro(seulementNonAffichees ? lignes.reduce((s, l) => s + l.cout, 0) : valeur)}
            hint={seulementNonAffichees ? "Avec la part des boosters" : "Au prix d'achat"}
          />
          <StatCard label="Articles en stock" value={String(quantite)} />
        </div>

        {rien ? (
          <EmptyState icon={PackageIcon} title="Aucun article ne correspond" />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {caseOuverts && (
              <li>
                <button
                  type="button"
                  onClick={() => setVoirOuverts(true)}
                  // Déjà ouverts : rien à vendre.
                  disabled={selection !== null}
                  className="flex h-full w-full flex-col rounded-xl border border-dashed border-border p-3 text-left transition-colors outline-none hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-muted-foreground">Ouverts · hors stock</span>
                    <PackageOpenIcon aria-hidden className="size-4 text-muted-foreground" />
                  </span>
                  <span className="mt-auto pt-3 text-lg font-semibold tabular-nums">{formatEuro(ouverts.valeur)}</span>
                  <span className="text-xs text-muted-foreground">{pluriel(ouverts.quantite, "article")}</span>
                </button>
              </li>
            )}
            {caseNonAffichees && (
              <li>
                <button
                  type="button"
                  aria-pressed={seulementNonAffichees}
                  onClick={basculerNonAffichees}
                  // Une même carte peut être dans les deux listes : on n'en change pas pendant une sélection.
                  disabled={selection !== null}
                  className="flex h-full min-h-24 w-full flex-col rounded-xl border border-dashed border-border p-3 text-left transition-colors outline-none hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40 aria-pressed:border-solid aria-pressed:border-primary aria-pressed:bg-primary/10"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">Cartes non affichées</span>
                    {seulementNonAffichees ? (
                      <EyeIcon aria-hidden className="size-4 shrink-0 text-primary" />
                    ) : (
                      <EyeOffIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    )}
                  </span>
                  <span className="mt-auto pt-3 text-lg font-semibold tabular-nums">
                    {pluriel(nonAffichees.reduce((n, l) => n + l.quantite_restante, 0), "carte")}
                  </span>
                  <span className="text-xs text-muted-foreground">{seulementNonAffichees ? "Revenir au stock" : "Seulement dans le set"}</span>
                </button>
              </li>
            )}
            {seulementNonAffichees && lignes.length === 0 && (
              <li className="flex items-center justify-center p-3 text-center text-sm text-muted-foreground">Aucune carte ne correspond</li>
            )}
            <Tuiles liste={liste} infos={infos} selection={selection} onToucher={onToucher} />
          </ul>
        )}

        {selection && <SelectionStock lots={lots} selection={selection} sources={sources} onFin={() => setSelection(null)} />}
        <StockDetailDialog infos={infos} ligne={detail} onClose={() => setDetailCle(null)} retour={retour} />
        <OuvertsDialog
          open={voirOuverts}
          onClose={() => {
            setVoirOuverts(false);
            // Retire ?ouverts=1 de l'adresse : recharger la page ne rouvre pas la liste.
            if (ouvertsInitial) window.history.replaceState(null, "", hrefAvec(chemin, {}, { flux: onglet }, { flux: "tout" }));
          }}
          lots={ouverts.lots}
          retour={retour}
          voirSet={
            avecSet
              ? () => {
                  setVoirOuverts(false);
                  changerFlux("set");
                }
              : undefined
          }
        />
      </div>
    </>
  );
}

type Liste = { tuiles: LigneStock[]; avecFlux: boolean; avecReste: boolean };

// En arrivant : les premières tuiles, puis toutes. Ensuite, un filtre ou une recherche répond tout de suite et la liste suit.
const Tuiles = memo(function Tuiles({
  liste,
  infos,
  selection,
  onToucher,
}: {
  liste: Liste;
  infos: Promise<InfosManquantes>;
  selection: Selection | null;
  onToucher: (ligne: LigneStock) => void;
}) {
  const debut = useMemo(() => ({ ...liste, tuiles: liste.tuiles.slice(0, PREMIERES_TUILES) }), [liste]);
  const { tuiles, avecFlux, avecReste } = useDeferredValue(liste, debut);
  // Place des tuiles qui arrivent (hauteur moyenne) : un retour en arrière retrouve sa position dans la page.
  const reste = tuiles === debut.tuiles ? liste.tuiles.length - tuiles.length : 0;
  return (
    <>
      {tuiles.map((ligne) => (
        <LigneTuile key={ligne.cle} ligne={ligne} infos={infos} avecReste={avecReste} avecFlux={avecFlux} choisi={selection?.has(ligne.cle)} onToucher={onToucher} />
      ))}
      {reste > 0 && (
        <li
          aria-hidden
          style={{ "--reste": reste } as CSSProperties}
          className="col-span-full h-[calc(var(--reste)*78px)] sm:h-[calc(var(--reste)*54px)] lg:h-[calc(var(--reste)*40px)]"
        />
      )}
    </>
  );
});
