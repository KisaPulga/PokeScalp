"use client";

import { type CSSProperties, memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, PackageIcon, PackageOpenIcon, RocketIcon, SearchIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Drapeau } from "@/components/drapeau";
import { ArticlePhoto } from "@/components/article-photo";
import { EmptyState } from "@/components/empty-state";
import { SegmentedControl } from "@/components/segmented";
import { StatCard } from "@/components/stat-card";
import { ToggleChips } from "@/components/toggle-chips";
import { FluxBadge } from "@/components/operations/operation-badges";
import { couleurCote, estTendance, valeurMarche } from "@/lib/cote";
import { formatDateMini, formatEuro, pluriel } from "@/lib/format";
import { libelleGradation } from "@/lib/gradation";
import { TYPE_RANDOM, optionsFlux } from "@/lib/labels";
import {
  type FluxFiltre,
  type LigneStock,
  type LotStock,
  dernierAchat,
  filtrerLots,
  grouperStock,
  recapOuverts,
  separerCartes,
  trierLignes,
  typesPresents,
} from "@/lib/stock";
import { atteintsDAbord, lignesVisees, prixVise } from "@/lib/prix-vise";
import type { InfosManquantes } from "@/lib/info-manquante";
import { type Selection, basculer } from "@/lib/selection";
import { hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";
import { SetView } from "@/components/blocs/set-view";
import type { PhotoCatalogue } from "@/lib/photo";
import type { SelectOption } from "@/components/forms/select-field";
import { MAX_SELECTION } from "@/schemas/operation.schema";
import { SelectionStock } from "./selection/selection-stock";
import { IconeInfoManquante } from "./info-manquante";
import { OuvertsDialog } from "./ouverts-dialog";
import { LignePrixVise } from "./prix-vise";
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
// set : cartes de l'extension (page d'une extension), affichées dans l'onglet « Set ». Sur cette page, les cartes
// en stock tiennent sur une seule tuile (total et nombre) qu'on déplie pour les voir.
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
  const [typesChoisis, setTypesChoisis] = useState<string[]>([]);
  const [recherche, setRecherche] = useState("");
  // Clé de la ligne affichée : la fenêtre suit le stock à jour (après une ouverture, une vente...).
  const [detailCle, setDetailCle] = useState<string | null>(null);
  const [cartesOuvertes, setCartesOuvertes] = useState(false);
  const [voirOuverts, setVoirOuverts] = useState(ouvertsInitial);
  const [viseActif, setViseActif] = useState(viseInitial);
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
  const groupe = useMemo(() => {
    if (!seulementVises) return grouperStock(visibles);
    return grouperStock(lignesVisees(visibles).flatMap((l) => l.lots));
  }, [visibles, seulementVises]);
  const { quantite, valeur } = groupe;
  // Page d'une extension : les cartes gardées seulement pour le Set comptent dans le total, sans être dans la liste.
  const setSeul = useMemo(
    () => (set === undefined ? 0 : visibles.reduce((n, l) => n + (l.afficher ? 0 : l.quantite_restante), 0)),
    [set, visibles]
  );
  const lignes = useMemo(() => {
    const triees = trierLignes(groupe.lignes, tri);
    return seulementVises ? atteintsDAbord(triees) : triees;
  }, [groupe, tri, seulementVises]);
  const ouverts = useMemo(() => recapOuverts(visibles), [visibles]);
  const detail = lignes.find((l) => l.cle === detailCle) ?? null;
  // Une recherche montre directement les cartes trouvées.
  const regroupees = useMemo(
    () => (set !== undefined && !recherche.trim() && !seulementVises ? separerCartes(lignes) : null),
    [set, recherche, seulementVises, lignes]
  );

  const tuiles = regroupees ? regroupees.autres : lignes;
  const avecFlux = flux === "tout";
  const liste = useMemo(() => ({ tuiles, avecFlux, avecReste: seulementVises }), [tuiles, avecFlux, seulementVises]);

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

  if (onglet === "set" && set) {
    return (
      <div className="flex flex-col gap-4">
        {onglets}
        <SetView cartes={set.cartes} lots={lots} idSerie={set.idSerie} />
      </div>
    );
  }

  if (lots.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {avecSet && onglets}
        <EmptyState icon={PackageIcon} title="Aucun article en stock" description="Tes achats non vendus apparaîtront ici." />
      </div>
    );
  }

  const rien = lignes.length === 0 && (ouverts.quantite === 0 || seulementVises);
  const retour = hrefAvec(chemin, {}, { flux: onglet }, { flux: "tout" });

  return (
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
              placeholder={flux === "random" ? "Rechercher un objet…" : "Rechercher un produit, une carte, une série…"}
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
        <StatCard label="Valeur du stock" value={formatEuro(valeur)} hint="Au prix d'achat" />
        <StatCard label="Articles en stock" value={String(quantite + (seulementVises ? 0 : setSeul))} hint={setSeul > 0 && !seulementVises ? `dont ${setSeul} dans le set` : undefined} />
      </div>

      {(lignes.length > 0 || selection) && (
        <div className="flex min-h-9 items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{selection && "Touche les articles à sélectionner."}</p>
          <Button type="button" variant="outline" size="lg" className="shrink-0" onClick={() => setSelection(selection ? null : new Map())}>
            {selection ? <XIcon /> : <CheckIcon />}
            {selection ? "Annuler" : "Sélectionner"}
          </Button>
        </div>
      )}

      {rien && setSeul > 0 && !seulementVises ? (
        <EmptyState icon={PackageIcon} title="Tes cartes sont dans le set" description="Ouvre l'onglet « Set » pour les voir." />
      ) : rien ? (
        <EmptyState icon={PackageIcon} title="Aucun article ne correspond" description="Change de flux, de type ou de recherche." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {ouverts.quantite > 0 && !seulementVises && (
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
          {regroupees && regroupees.cartes.length > 0 && (
            <li>
              <button
                type="button"
                onClick={() => setCartesOuvertes((o) => !o)}
                aria-expanded={cartesOuvertes}
                aria-controls="cartes-en-stock"
                className="flex h-full w-full flex-col rounded-xl border border-border bg-card p-3 text-left transition-colors outline-none hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:border-primary/60"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-muted-foreground">Cartes</span>
                  <IconeInfoManquante lots={regroupees.cartes.flatMap((l) => l.lots)} infos={infos} className="ml-auto" />
                  <ChevronDownIcon
                    aria-hidden
                    className={cn("size-4 text-muted-foreground transition-transform", cartesOuvertes && "rotate-180")}
                  />
                </span>
                <span className="mt-1 text-sm font-medium">{pluriel(regroupees.cartes.length, "carte différente", "cartes différentes")}</span>
                <span className="flex flex-1 items-end gap-2">
                  <span className="flex shrink-0 flex-col pt-3">
                    <span className="text-lg font-semibold tabular-nums">{formatEuro(regroupees.valeur)}</span>
                    <span className="text-xs text-muted-foreground">{pluriel(regroupees.quantite, "carte")}</span>
                  </span>
                  {regroupees.photos.length > 0 && (
                    <span className="relative -mr-1 -mb-1 flex-1 self-stretch">
                      {regroupees.photos.map((url, i) => (
                        <ArticlePhoto
                          key={url}
                          url={url}
                          className={cn(i === 1 && "-translate-x-3 -rotate-6", i === 2 && "-translate-x-6 -rotate-12")}
                        />
                      )).reverse()}
                    </span>
                  )}
                </span>
              </button>
            </li>
          )}
          <Tuiles liste={liste} infos={infos} selection={selection} onToucher={onToucher} />
        </ul>
      )}

      {regroupees && regroupees.cartes.length > 0 && cartesOuvertes && (
        <section id="cartes-en-stock" aria-label="Cartes en stock" className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-muted-foreground">Cartes</h3>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {regroupees.cartes.map((ligne) => (
              <LigneTuile key={ligne.cle} ligne={ligne} infos={infos} avecFlux={avecFlux} choisi={selection?.has(ligne.cle)} onToucher={onToucher} />
            ))}
          </ul>
        </section>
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

const LigneTuile = memo(function LigneTuile({
  ligne,
  infos,
  avecFlux,
  avecReste = false,
  choisi,
  onToucher,
}: {
  ligne: LigneStock;
  infos: Promise<InfosManquantes>;
  avecFlux: boolean;
  // Ce qu'il manque pour atteindre le prix visé.
  avecReste?: boolean;
  // Pendant une sélection : la tuile est choisie, ou pas (undefined : pas de sélection en cours).
  choisi?: boolean;
  onToucher: (ligne: LigneStock) => void;
}) {
  const marche = valeurMarche(ligne);
  const { atteint } = prixVise(ligne);
  // Prix visé atteint : tuile dorée, textes foncés pour rester lisibles.
  const discret = atteint ? "text-primary-foreground/80" : "text-muted-foreground";
  return (
    <li>
      <button
        type="button"
        onClick={() => onToucher(ligne)}
        aria-pressed={choisi}
        className={cn(
          "relative flex h-full w-full flex-col rounded-xl border px-3 pt-[15px] pb-[9px] text-left transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          atteint
            ? "tuile-or border-or-vif text-primary-foreground hover:brightness-105 [&_[data-slot=badge]]:border-primary-foreground/50 [&_[data-slot=badge]]:text-primary-foreground"
            : "border-border bg-card hover:border-primary/40 hover:bg-muted/40",
          choisi && "border-primary ring-2 ring-primary"
        )}
      >
        {choisi !== undefined && (
          <span
            aria-hidden
            className={cn(
              "absolute -top-2 -left-2 z-10 flex size-6 items-center justify-center rounded-full border-2",
              choisi ? "border-background bg-primary text-primary-foreground" : "border-muted-foreground bg-background"
            )}
          >
            {choisi && <CheckIcon className="size-3.5" strokeWidth={3} />}
          </span>
        )}
        {/* Date d'achat dans la marge du haut : elle ne prend aucune place, la tuile garde sa taille. */}
        <span className={cn("absolute top-[3px] right-3 text-[0.625rem] leading-none tabular-nums", discret)}>
          <span className="sr-only">Acheté le </span>
          {formatDateMini(dernierAchat(ligne))}
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className={cn("truncate text-xs", discret)}>
            {/* Random : le badge du flux suffit. */}
            {ligne.flux !== "random" && [ligne.type_libelle, ligne.sous_type_libelle, libelleGradation(ligne)].filter(Boolean).join(" · ")}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {ligne.langue !== "fr" && <Drapeau langue={ligne.langue} />}
            {avecFlux && <FluxBadge flux={ligne.flux} />}
          </span>
        </span>
        <span className="mt-1 line-clamp-2 text-sm font-medium">{ligne.nom}</span>
        {/* Bas de la card : prix à gauche, photo à droite dans tout l'espace libre (sans agrandir la card). */}
        <span className="flex flex-1 items-end gap-2">
          <span className="flex shrink-0 flex-col pt-3">
            <span className={cn("text-lg font-semibold whitespace-nowrap tabular-nums", ligne.lots.some((l) => l.booster) && discret)}>
              {formatEuro(ligne.cout)}
            </span>
            {/* Prix du marché toujours sous le prix d'achat, même pas encore trouvé : les cards restent alignées. */}
            {ligne.flux !== "random" && (
              <span
                className={cn(
                  "flex items-center gap-1.5 text-xs font-medium whitespace-nowrap tabular-nums",
                  marche === null ? discret : couleurCote(marche, ligne.cout),
                  atteint && marche !== null && (marche < ligne.cout ? "text-[#7a1416]" : "text-[#0b4a24]")
                )}
              >
                <span className="sr-only">Prix du marché : </span>
                {marche === null ? "— €" : `${estTendance(ligne.lots) ? "≈ " : ""}${formatEuro(marche)}`}
                <IconeInfoManquante lots={ligne.lots} infos={infos} className={atteint ? "text-primary-foreground" : undefined} />
              </span>
            )}
            <LignePrixVise ligne={ligne} avecReste={avecReste} />
            <span className={cn("text-xs", discret)}>{pluriel(ligne.quantite, "article")}</span>
          </span>
          {ligne.image_url && (
            <span className="relative -mr-1 -mb-1 min-w-0 flex-1 self-stretch">
              <ArticlePhoto url={ligne.image_url} />
            </span>
          )}
        </span>
      </button>
    </li>
  );
});
