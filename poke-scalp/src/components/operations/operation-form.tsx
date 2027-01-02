"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ChevronLeftIcon, Loader2Icon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FormAlert } from "@/components/forms/form-alert";
import { NumberField } from "@/components/forms/number-field";
import { SimpleSelect } from "@/components/forms/select-field";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { PageHeader } from "@/components/layout/page-header";
import { Scanner } from "@/components/scan/scanner";
import { SegmentedControl } from "@/components/segmented";
import { useActionForm } from "@/hooks/use-action-form";
import { usePhotoPerso } from "@/hooks/use-photo-perso";
import { type Lien, totalLie } from "@/lib/fifo";
import { derniereDate, retenirDate } from "@/lib/derniere-date";
import { aujourdhui, formatEuro } from "@/lib/format";
import { LABELS_GRADATION, NOTES_GRADATION, formatNote, type LabelGradation, libelleGradation } from "@/lib/gradation";
import { FLUX_LABEL, SOURCE_BOOSTER, TYPE_AUTRE, TYPE_LABEL, TYPE_RANDOM } from "@/lib/labels";
import { Drapeau } from "@/components/drapeau";
import { LANGUES, LANGUE_LABEL, type Langue, memesExtensions, seriesDeLangue } from "@/lib/langue";
import { PHOTO_AVANT, PHOTO_DOS, type PhotoCatalogue, nomDeCarte } from "@/lib/photo";
import { type CalculBooster, texteCalcul } from "@/lib/prix-booster";
import { revenir } from "@/lib/parcours";
import { annoncerPosition } from "@/lib/position";
import { avecRedirection } from "@/lib/redirection";
import { cn } from "@/lib/utils";
import type { CarteScannee } from "@/lib/scan";
import { produitParDefaut, produitsPourSerie } from "@/lib/produit";
import { decomposerType, precisionsDe, produitCorrespond, typesPrincipaux } from "@/lib/type-item";
import { createOperationAction, createProduitAction, updateOperationAction } from "@/server/actions/operation.action";
import { FLUX, TYPES_OPERATION, operationSchema, type OperationValues } from "@/schemas/operation.schema";
import type { Catalogue, ProduitOption } from "@/server/services/catalogue.service";
import { ArticleVendu } from "./article-vendu";
import { ChoixType } from "./choix-type";
import { EnteteEtape } from "./etapes";
import { LiensPanel } from "./liens-panel";
import { PhotoField } from "./photo-field";
import { ProduitCombobox, produitLabel } from "./produit-combobox";
import { ProduitDialog } from "./produit-dialog";
import { SerieCombobox } from "./serie-combobox";
import { SourceCombobox, useSource } from "./source-combobox";

// Champs qui décrivent l'article : cachés sur la fiche courte de vente.
const CHAMPS_ARTICLE = [
  "type_operation",
  "flux",
  "id_produit",
  "nom_libre",
  "id_gradation",
  "note_gradation",
  "label_gradation",
  "langue",
  "id_serie",
  "image_url",
] as const;
const SANS_PRECISION = "aucune";
// Boutons de la première étape : les plus utilisés d'abord, un nouveau type à la fin.
const ORDRE_TYPES = ["Carte", "Scellé", "Booster", TYPE_AUTRE];
const rangType = (libelle: string) => (ORDRE_TYPES.indexOf(libelle) + ORDRE_TYPES.length + 1) % (ORDRE_TYPES.length + 1);
const SANS_LABEL = "aucun";
const NOTE_OPTIONS = NOTES_GRADATION.map((n) => ({ value: String(n), label: formatNote(n) }));
const LABEL_OPTIONS = [{ value: SANS_LABEL, label: "Aucun" }, ...LABELS_GRADATION];
const LANGUE_OPTIONS = LANGUES.map((value) => ({
  value,
  label: LANGUE_LABEL[value],
  // size-auto : sinon la liste impose sa taille carrée aux icônes.
  icone: <Drapeau langue={value} muet className="size-auto h-3.5 w-[1.3125rem]" />,
}));
const ETAT_OPTIONS = [
  { value: "loose", label: "Non gradée" },
  { value: "gradee", label: "Gradée" },
];
const TYPE_OPTIONS = TYPES_OPERATION.map((value) => ({ value, label: TYPE_LABEL[value] }));
type Provenance = "achetee" | "booster";
const PROVENANCE_OPTIONS = [
  { value: "achetee", label: "Achetée" },
  { value: "booster", label: "Ouverte d'un booster" },
] as const satisfies readonly { value: Provenance; label: string }[];

// Étape de l'ajout où se trouve un champ : 0 = quoi, 1 = quel article, 2 = combien.
function etapeDuChamp(champ: string): number {
  if (champ === "type_operation" || champ === "flux") return 0;
  return champ.startsWith("photo_perso") || (CHAMPS_ARTICLE as readonly string[]).includes(champ) ? 1 : 2;
}

export type OperationFormMode =
  | { kind: "creation" }
  // achatVendu : achat déjà lié à des ventes (flux, produit et nom bloqués par la base).
  | { kind: "modification"; id: string; achatVendu: boolean };

export function OperationForm({
  catalogue,
  randomActif,
  mode,
  defaultValues,
  booster = null,
  photoPersoUrl = null,
  photoPersoDosUrl = null,
  retour = null,
  scan = false,
  venteRapide = null,
  depuisSet = false,
}: {
  catalogue: Catalogue;
  // Option du profil : la catégorie Random est proposée.
  randomActif: boolean;
  mode: OperationFormMode;
  defaultValues: OperationValues;
  // Lien d'affichage de la photo de l'utilisateur déjà enregistrée (modification).
  // Carte de booster déjà enregistrée : son prix calculé, affiché en gris.
  booster?: CalculBooster | null;
  photoPersoUrl?: string | null;
  photoPersoDosUrl?: string | null;
  // Page d'où l'on vient (stock, extension) : on y revient après l'enregistrement.
  retour?: string | null;
  // Formulaire vide, et scan par IA disponible : le bouton « Scanner la carte » est proposé en haut.
  scan?: boolean;
  // « Vendre » depuis un article : fiche courte, l'article est seulement rappelé en haut. unSeul : un seul en stock.
  venteRapide?: { unSeul: boolean } | null;
  // Ajout d'une carte depuis un set : la date du précédent est proposée.
  depuisSet?: boolean;
}) {
  const router = useRouter();
  const enModification = mode.kind === "modification";
  const verrouille = enModification && mode.achatVendu;

  // Ajout : une question par écran. Modification et « Vendre » depuis un article : tout sur une page.
  const enEtapes = !enModification && venteRapide === null;
  const [etape, setEtape] = useState(() => {
    const produit = catalogue.produits.find((p) => p.id_produit === defaultValues.id_produit);
    if (!produit || defaultValues.flux === "random") return 0;
    // Article déjà connu (ex. carte touchée dans l'onglet Set) : il ne reste que l'achat.
    const nomRequis = catalogue.types.find((t) => t.id_type_item === produit.id_type_item)?.nom_libre_requis ?? false;
    return nomRequis && !defaultValues.nom_libre ? 1 : 2;
  });
  const titreRef = useRef<HTMLHeadingElement>(null);
  const allerA = (n: number) => {
    setEtape(n);
    window.scrollTo(0, 0);
    titreRef.current?.focus({ preventScroll: true });
  };

  const [produits, setProduits] = useState(catalogue.produits);
  // Type principal (Scellé, Booster, Carte, Autre) et précision facultative (ex. ETB).
  const [{ principal: typeItem, precision }, setType] = useState(() =>
    decomposerType(
      catalogue.types,
      catalogue.produits.find((p) => p.id_produit === defaultValues.id_produit)?.id_type_item ?? ""
    )
  );
  const [recherche, setRecherche] = useState("");
  const [dialogOuvert, setDialogOuvert] = useState(false);
  const [creationLibre, startCreationLibre] = useTransition();

  const form = useForm<OperationValues>({ resolver: zodResolver(operationSchema), defaultValues });
  const { control, setValue } = form;
  // Photos prises par l'utilisateur : l'avant (ou l'objet), et le dos pour l'achat d'une carte.
  const [cheminPhoto, cheminPhotoDos] = useWatch({ control, name: ["photo_perso", "photo_perso_dos"] });
  const photo = usePhotoPerso(cheminPhoto, () => setValue("photo_perso", null), photoPersoUrl);
  const photoDos = usePhotoPerso(cheminPhotoDos, () => setValue("photo_perso_dos", null), photoPersoDosUrl);
  const nouvellesPhotos = () => {
    const photos = new FormData();
    if (photo.nouvelle) photos.append(PHOTO_AVANT, photo.nouvelle);
    if (photoDos.nouvelle) photos.append(PHOTO_DOS, photoDos.nouvelle);
    return photos;
  };

  const confirmer = () => {
    // La page d'où l'on vient se rouvre là où on l'avait laissée.
    annoncerPosition(true);
    if (depuisSet) retenirDate(form.getValues("date_operation"));
    toast.success(mode.kind === "creation" ? "Opération enregistrée" : "Opération modifiée");
  };
  const { onSubmit, pending, formError } = useActionForm(
    form,
    // L'action ouvre elle-même la page suivante, en remplaçant celle-ci : le bouton retour ne ramène jamais au
    // formulaire déjà enregistré, mais à la page d'où on l'a ouvert (bouton « + », stock, extension...).
    (values) =>
      avecRedirection(
        mode.kind === "creation"
          ? createOperationAction(values, retour, nouvellesPhotos())
          : updateOperationAction(mode.id, values, retour, nouvellesPhotos()),
        confirmer
      ).then((resultat) => {
        // Refus du serveur sur un champ d'une étape précédente : on y retourne.
        if (enEtapes && resultat && !resultat.ok && resultat.fieldErrors) {
          const etapes = Object.keys(resultat.fieldErrors).map(etapeDuChamp);
          if (etapes.length > 0 && Math.min(...etapes) < 2) allerA(Math.min(...etapes));
        }
        return resultat;
      }),
    // Modification sans page de retour : on revient simplement en arrière.
    (id) => {
      confirmer();
      window.addEventListener("popstate", () => router.refresh(), { once: true });
      revenir(router, `/operations/${id}`);
    }
  );

  // Date fixée côté navigateur : celle du jour (fuseau de l'utilisateur, pas celui du serveur), ou du dernier ajout au set.
  useEffect(() => {
    if (!form.getValues("date_operation")) setValue("date_operation", (depuisSet && derniereDate()) || aujourdhui());
  }, [form, setValue, depuisSet]);

  const [
    type,
    flux,
    idProduit,
    nomLibre,
    gradee,
    idGradation,
    noteGradation,
    labelGradation,
    langue,
    idSerie,
    imageUrl,
    quantite,
    prixUnitaire,
    dateOperation,
    idSource,
    prixGradation,
    liens,
  ] = useWatch({
    control,
    name: [
      "type_operation",
      "flux",
      "id_produit",
      "nom_libre",
      "gradee",
      "id_gradation",
      "note_gradation",
      "label_gradation",
      "langue",
      "id_serie",
      "image_url",
      "quantite",
      "prix_unitaire",
      "date_operation",
      "id_source",
      "prix_gradation",
      "liens",
    ],
  });

  const typeCourant = catalogue.types.find((t) => t.id_type_item === typeItem);
  const nomLibreRequis = typeCourant?.nom_libre_requis ?? false;
  // Type « Autre » : on choisit un article existant ou on écrit simplement le sien.
  const estAutre = typeCourant?.libelle === TYPE_AUTRE;
  // Random : objet sans rapport avec Pokémon, décrit seulement par son nom (ni type, ni série, ni gradation).
  const estRandom = flux === "random";
  const estCarte = nomLibreRequis && !estRandom;
  const produitRandom = useMemo(() => {
    const typeRandom = catalogue.types.find((t) => t.libelle === TYPE_RANDOM);
    return catalogue.produits.find((p) => p.id_type_item === typeRandom?.id_type_item) ?? null;
  }, [catalogue]);
  const fluxOptions = FLUX.filter((f) => f !== "random" || (randomActif && produitRandom)).map((value) => ({
    value,
    label: FLUX_LABEL[value],
  }));
  const carteGradee = estCarte && gradee;
  // Gold / Black Label : seulement pour les sociétés qui le proposent (ex. CCC).
  const avecLabel = catalogue.gradations.find((g) => g.id_gradation === idGradation)?.avec_label ?? false;
  const precisions = useMemo(() => precisionsDe(catalogue.types, typeItem), [catalogue.types, typeItem]);
  // Extensions de la langue choisie : le japonais a les siennes.
  const series = useMemo(() => seriesDeLangue(catalogue.series, langue), [catalogue.series, langue]);
  // Produits proposés pour un type, une précision, une langue et une série (sans série : ceux des extensions de la langue).
  const candidats = useCallback(
    (principal: string, prec: string, serie: string, l: Langue) => {
      const extensions = new Set(seriesDeLangue(catalogue.series, l).map((s) => s.id_serie));
      return produitsPourSerie(
        produits.filter(
          (p) =>
            produitCorrespond(catalogue.types, p.id_type_item, principal, prec) &&
            (!p.id_serie || extensions.has(p.id_serie))
        ),
        serie
      );
    },
    [produits, catalogue.types, catalogue.series]
  );
  // Fiche courte : jusqu'à « Modifier l'article », ou si une erreur concerne un champ caché.
  const [deplie, setDeplie] = useState(venteRapide === null);
  const { errors } = form.formState;
  const courte = !deplie && type === "vente" && !CHAMPS_ARTICLE.some((champ) => errors[champ]);
  const sansQuantite = courte && venteRapide?.unSeul === true && !errors.quantite;
  // Vente depuis un article du stock, tant que c'est bien cet article : elle doit sortir du stock.
  const lienObligatoire =
    venteRapide !== null &&
    type === "vente" &&
    flux === defaultValues.flux &&
    idProduit === defaultValues.id_produit &&
    nomLibre.trim() === defaultValues.nom_libre &&
    langue === defaultValues.langue &&
    idSerie === defaultValues.id_serie &&
    gradee === defaultValues.gradee &&
    idGradation === defaultValues.id_gradation &&
    noteGradation === defaultValues.note_gradation &&
    labelGradation === defaultValues.label_gradation;
  const [lienManquant, setLienManquant] = useState(false);
  const produitChoisi = produits.find((p) => p.id_produit === idProduit) ?? null;
  // Le produit déjà choisi reste proposé (ex. modification d'un ancien achat sans série).
  const produitsDuType = useMemo(() => {
    const liste = candidats(typeItem, precision, idSerie, langue);
    return produitChoisi && !liste.includes(produitChoisi) ? [produitChoisi, ...liste] : liste;
  }, [candidats, typeItem, precision, idSerie, langue, produitChoisi]);
  // Cartes : un seul produit générique ("Carte"), choisi d'office ; le champ Produit serait redondant.
  const produitImplicite = nomLibreRequis && produitsDuType.length === 1 && produitChoisi !== null;
  // Série de l'article : celle choisie, sinon celle du produit (photos proposées dans son catalogue).
  const idSerieEffective = idSerie || produitChoisi?.id_serie || "";
  // Carte achetée ou tirée d'un booster (source « Booster ouvert », prix calculé) : ni prix ni source à saisir.
  const sourceBooster = catalogue.sources.find((s) => s.libelle === SOURCE_BOOSTER) ?? null;
  const choixProvenance = type === "achat" && estCarte && sourceBooster !== null;
  const ouverteBooster = choixProvenance && idSource === sourceBooster?.id_source;
  // « Booster ouvert » n'est proposé que pour une carte (par la provenance).
  const sourceOptions = catalogue.sources
    .filter((s) => s.id_source !== sourceBooster?.id_source || (!choixProvenance && s.id_source === idSource))
    .map((s) => ({ value: s.id_source, label: s.libelle }));
  const source = useSource({
    options: sourceOptions,
    value: idSource,
    onChange: (id) => setValue("id_source", id, { shouldValidate: id !== "", shouldDirty: true }),
  });
  const choisirProvenance = (provenance: Provenance) => {
    const booster = provenance === "booster";
    setValue("prix_unitaire", booster ? 0 : NaN, { shouldValidate: booster });
    setValue("id_source", booster ? (sourceBooster?.id_source ?? "") : "", { shouldValidate: booster });
    source.setTexte("");
    // Affichée dans la collection, sauf une carte tirée d'un booster ajoutée depuis l'onglet Set.
    setValue("afficher_collection", !booster || defaultValues.afficher_collection);
  };
  // Achat d'une carte gradée : le prix de la gradation s'ajoute au prix de la carte.
  const gradationPayee = carteGradee && type === "achat";
  const prixTotalUnitaire = prixUnitaire + (gradationPayee ? prixGradation : 0);
  const total = Number.isFinite(quantite) && Number.isFinite(prixTotalUnitaire) ? quantite * prixTotalUnitaire : null;

  // Nouveau type ou nouvelle précision : on garde le produit s'il correspond encore, sinon on le retire.
  const choisirType = (principal: string, nouvellePrecision: string) => {
    setType({ principal, precision: nouvellePrecision });
    // « Autre » n'a pas de langue : on revient au français, et une extension japonaise est retirée.
    const autre = catalogue.types.find((t) => t.id_type_item === principal)?.libelle === TYPE_AUTRE;
    const nouvelleLangue = autre ? "fr" : langue;
    const serie = memesExtensions(nouvelleLangue, langue) ? idSerie : "";
    setValue("langue", nouvelleLangue);
    setValue("id_serie", serie);
    // Loose / gradée ne concerne que les cartes : on repart de "loose" en changeant de type.
    if (principal !== typeItem) {
      setValue("gradee", false);
      setValue("id_gradation", "");
      setValue("note_gradation", null);
      setValue("label_gradation", null);
      // Une photo de carte ne convient pas à un produit scellé (et inversement).
      setValue("image_url", null);
    }
    ajusterProduit(principal, nouvellePrecision, serie, nouvelleLangue);
  };

  // Entrer dans Random ou en sortir change d'article : on repart d'un article vide (quantité, prix, date gardés).
  const choisirFlux = (nouveau: OperationValues["flux"]) => {
    if ((nouveau === "random") !== estRandom) {
      choisirType(nouveau === "random" ? (produitRandom?.id_type_item ?? "") : "", "");
      setValue("id_produit", nouveau === "random" ? (produitRandom?.id_produit ?? "") : "");
      setValue("langue", "fr");
      setValue("id_serie", "");
      setValue("nom_libre", "");
      photoDos.retirer();
      if (ouverteBooster) choisirProvenance("achetee");
      form.clearErrors();
    }
    setValue("flux", nouveau);
  };

  // Type ou série changé : le produit est gardé s'il correspond encore ; sinon il est choisi d'office
  // quand c'est évident (ex. Scellé + ETB + 30ᵉ Anniversaire -> « ETB 30ᵉ Anniversaire »), ou retiré.
  const ajusterProduit = (principal: string, prec: string, serie: string, l: Langue) => {
    const liste = candidats(principal, prec, serie, l);
    if (produitChoisi && liste.includes(produitChoisi)) return;
    const libelleType = catalogue.types.find((t) => t.id_type_item === (prec || principal))?.libelle ?? null;
    const serieNom = catalogue.series.find((s) => s.id_serie === serie)?.nom ?? null;
    const auto = produitParDefaut(liste, libelleType, serieNom);
    setValue("id_produit", auto?.id_produit ?? "", { shouldValidate: auto !== null });
  };

  const choisirSerie = (serie: string) => {
    setValue("id_serie", serie);
    ajusterProduit(typeItem, precision, serie, langue);
  };

  // Vers le japonais (ou depuis) : les extensions changent, la série est à rechoisir. La photo d'une carte est celle
  // de son ancienne langue : elle est retirée aussi (jamais la photo prise par l'utilisateur).
  const choisirLangue = (nouvelle: Langue) => {
    const memes = memesExtensions(nouvelle, langue);
    setValue("langue", nouvelle);
    if (!memes || estCarte) setValue("image_url", null);
    if (memes) return;
    // Nom rempli par la photo du catalogue : c'est celui de l'ancienne carte. Un nom écrit à la main est gardé.
    if (estCarte && imageUrl) setValue("nom_libre", "");
    setValue("id_serie", "");
    ajusterProduit(typeItem, precision, "", nouvelle);
  };

  // Un produit rattaché à une série (ex. ETB Nuit Noire) pré-remplit la série de l'opération.
  const choisirProduit = (produit: ProduitOption | null) => {
    setValue("id_produit", produit?.id_produit ?? "", { shouldValidate: true });
    if (produit?.id_serie) setValue("id_serie", produit.id_serie);
  };

  // Photo prise dans le catalogue : elle remplit l'article (nom de la carte, ou produit scellé de même photo).
  const choisirPhoto = (url: string | null, photo?: PhotoCatalogue) => {
    setValue("image_url", url);
    if (!photo || verrouille) return;
    if (nomLibreRequis) {
      setValue("nom_libre", nomDeCarte(photo), { shouldValidate: true });
      return;
    }
    const produit = produits.find((p) => p.image_url !== null && (p.image_url === photo.url || p.image_url === photo.secours));
    if (!produit) return;
    setType(decomposerType(catalogue.types, produit.id_type_item));
    choisirProduit(produit);
  };

  // Carte scannée : type, langue, extension, nom et photo. La photo scannée devient celle de l'article ; celle du
  // catalogue reste derrière, si on la retire. Il ne reste que l'état, le prix et la source.
  const carteGenerique = useMemo(() => {
    const typesCarte = new Set(typesPrincipaux(catalogue.types).filter((t) => t.nom_libre_requis).map((t) => t.id_type_item));
    return catalogue.produits.find((p) => typesCarte.has(p.id_type_item) && p.statut === "approved") ?? null;
  }, [catalogue]);
  const remplirCarte = (carte: CarteScannee, url: string, scannee: Blob) => {
    if (!carteGenerique) return;
    if (carteGenerique.id_type_item !== typeItem) choisirType(carteGenerique.id_type_item, "");
    setValue("langue", carte.langue);
    setValue("id_serie", carte.id_serie);
    setValue("id_produit", carteGenerique.id_produit, { shouldValidate: true });
    setValue("nom_libre", nomDeCarte(carte.photo), { shouldValidate: true });
    setValue("image_url", url);
    photo.utiliser(scannee);
    photoDos.retirer();
    toast.success(`${nomDeCarte(carte.photo)} · ${carte.serie_nom}`);
    if (enEtapes) allerA(1);
  };

  const produitCree = (produit: ProduitOption, libre = false) => {
    setProduits((liste) => [...liste, produit].sort((a, b) => a.nom.localeCompare(b.nom, "fr")));
    setType(decomposerType(catalogue.types, produit.id_type_item));
    choisirProduit(produit);
    toast.success(libre ? `« ${produit.nom} » ajouté` : `Produit « ${produit.nom} » créé (en attente de validation)`);
  };

  // « Autre » : texte tapé qui ne correspond à aucun article existant -> proposé tel quel.
  const texteLibre = recherche.trim();
  const proposerTexteLibre =
    estAutre &&
    !verrouille &&
    texteLibre.length > 0 &&
    !produitsDuType.some((p) =>
      [p.nom, produitLabel(p)].some((n) => n.localeCompare(texteLibre, "fr", { sensitivity: "base" }) === 0)
    );
  const utiliserTexteLibre = () =>
    startCreationLibre(async () => {
      const result = await createProduitAction({ nom: texteLibre, id_type_item: typeItem, id_serie: idSerie || null });
      if (result.ok) produitCree(result.data, true);
      else toast.error(result.error);
    });

  // Article « Autre » écrit mais pas encore ajouté : on l'ajoute avant de continuer.
  const ajouterTexteLibre = async (): Promise<boolean> => {
    if (!proposerTexteLibre || idProduit) return true;
    const result = await createProduitAction({ nom: texteLibre, id_type_item: typeItem, id_serie: idSerie || null });
    if (result.ok) produitCree(result.data, true);
    else toast.error(result.error);
    return result.ok;
  };

  // « Suivant » : l'article doit être complet. Le schéma ne vérifie la gradation qu'une fois tout rempli.
  const [verification, startVerification] = useTransition();
  const suivant = () =>
    startVerification(async () => {
      if (etape === 0) return allerA(1);
      const libre = proposerTexteLibre && !idProduit;
      if (!(await ajouterTexteLibre())) return;
      const manques: [keyof OperationValues, string][] = [];
      if (!idProduit && !libre) manques.push(["id_produit", estAutre ? "Choisis un article" : "Choisis un produit"]);
      if (nomLibreRequis && !nomLibre.trim())
        manques.push(["nom_libre", estRandom ? "Indique le nom de l'objet" : "Indique le nom de la carte"]);
      if (carteGradee && !idGradation) manques.push(["id_gradation", "Choisis la société de gradation"]);
      if (carteGradee && noteGradation === null) manques.push(["note_gradation", "Choisis la note"]);
      if (manques.length === 0) return allerA(2);
      manques.forEach(([champ, message], n) => form.setError(champ, { message }, { shouldFocus: n === 0 }));
    });
  // Champ rempli : son message disparaît tout de suite.
  const { clearErrors } = form;
  useEffect(() => {
    if (idProduit) clearErrors("id_produit");
    if (nomLibre.trim()) clearErrors("nom_libre");
    if (idGradation || !gradee) clearErrors("id_gradation");
    if (noteGradation !== null || !gradee) clearErrors("note_gradation");
  }, [clearErrors, idProduit, nomLibre, gradee, idGradation, noteGradation]);

  const envoyer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Touche Entrée avant la dernière étape : on avance, on n'enregistre pas.
    if (enEtapes && etape < 2) {
      if (etape === 1 || typeItem) suivant();
      return;
    }
    if (!(await ajouterTexteLibre())) return;
    if ((await source.valider()) === null) return;
    if (lienObligatoire && totalLie(liens) !== quantite) {
      setLienManquant(true);
      // Les autres erreurs (prix, source...) s'affichent en même temps.
      await form.trigger();
      return;
    }
    await onSubmit(e);
    if (!enEtapes) return;
    const premiere = CHAMPS_ARTICLE.filter((champ) => form.getFieldState(champ).error).map(etapeDuChamp);
    if (premiere.length > 0) allerA(Math.min(...premiere));
  };

  const changerLiens = useCallback((l: Lien[]) => setValue("liens", l, { shouldValidate: false }), [setValue]);

  // Toujours dans la partie prix, à côté de celui de la carte.
  const champGradation = gradationPayee && (
    <NumberField control={control} name="prix_gradation" label="Prix de la gradation" decimal suffix="€" placeholder="0,00" />
  );
  const champQuantite = <NumberField control={control} name="quantite" label="Quantité" placeholder="1" />;
  const champDate = <TextField control={control} name="date_operation" label="Date" type="date" />;

  const typesParUsage = typesPrincipaux(catalogue.types).sort((a, b) => rangType(a.libelle) - rangType(b.libelle));
  const visible = (n: number) => !enEtapes || etape === n;
  const titre =
    etape === 0
      ? type === "vente"
        ? "Qu'est-ce que tu vends ?"
        : "Qu'est-ce que tu ajoutes ?"
      : etape === 2
        ? "Combien ?"
        : estCarte
          ? "Quelle carte ?"
          : estRandom
            ? "Quel objet ?"
            : estAutre
              ? "Quel article ?"
              : "Quel produit ?";

  return (
    <form noValidate onSubmit={envoyer} className="flex max-w-2xl flex-col gap-5">
      {enEtapes && <EnteteEtape etape={etape} titre={titre} ref={titreRef} />}
      {venteRapide && <PageHeader title="Nouvelle opération" />}
      {formError && <FormAlert>{formError}</FormAlert>}

      {!courte && (
        <>
          <div className={cn("flex flex-col gap-5", !visible(0) && "hidden")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                {!enEtapes && <FieldLabel>Type d&apos;opération</FieldLabel>}
                <Controller
                  control={control}
                  name="type_operation"
                  render={({ field }) => (
                    <SegmentedControl
                      label="Type d'opération"
                      options={TYPE_OPTIONS}
                      value={field.value}
                      onChange={field.onChange}
                      disabled={enModification}
                      className="sm:w-full"
                    />
                  )}
                />
              </Field>
              <Field>
                {!enEtapes && <FieldLabel>Flux</FieldLabel>}
                <Controller
                  control={control}
                  name="flux"
                  render={({ field }) => (
                    <SegmentedControl
                      label="Flux"
                      options={fluxOptions}
                      value={field.value}
                      onChange={choisirFlux}
                      disabled={verrouille}
                      className="sm:w-full"
                    />
                  )}
                />
              </Field>
            </div>

            {verrouille && (
              <p className="text-sm text-muted-foreground">
                Achat lié à des ventes : l&apos;article et son flux ne peuvent plus changer.
              </p>
            )}


            {enEtapes ? (
              !estRandom && (
                <>
                  {scan && carteGenerique && (
                    <>
                      <Scanner onCarte={remplirCarte} />
                      <p className="-my-1 text-center text-sm text-muted-foreground">ou choisis</p>
                    </>
                  )}
                  <ChoixType
                    types={typesParUsage}
                    choisi={typeItem}
                    onChoisir={(id) => {
                      if (id !== typeItem) choisirType(id, "");
                      allerA(1);
                    }}
                  />
                </>
              )
            ) : (
              <Field className={estRandom ? "hidden" : undefined}>
                <FieldLabel htmlFor="type_item">Type d&apos;article</FieldLabel>
                <SimpleSelect
                  id="type_item"
                  placeholder="Choisir"
                  options={typesPrincipaux(catalogue.types).map((t) => ({ value: t.id_type_item, label: t.libelle }))}
                  value={typeItem}
                  onChange={(id) => choisirType(id, "")}
                  disabled={verrouille}
                />
              </Field>
            )}
          </div>

          <div className={cn("flex flex-col gap-5", !visible(1) && "hidden")}>
            {/* La langue avant la série : elle change les extensions proposées. */}
            {typeItem && !estAutre && !estRandom && (
              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="langue">Langue</FieldLabel>
                  <SimpleSelect
                    id="langue"
                    options={LANGUE_OPTIONS}
                    value={langue}
                    onChange={(l) => choisirLangue(l as Langue)}
                    disabled={verrouille}
                  />
                </Field>
                {estCarte && (
                  <Field>
                    <FieldLabel htmlFor="etat">État</FieldLabel>
                    <SimpleSelect
                      id="etat"
                      options={ETAT_OPTIONS}
                      value={gradee ? "gradee" : "loose"}
                      onChange={(v) => {
                        setValue("gradee", v === "gradee");
                        if (v === "gradee") return;
                        setValue("id_gradation", "");
                        setValue("note_gradation", null);
                        setValue("label_gradation", null);
                      }}
                      disabled={verrouille}
                    />
                  </Field>
                )}
                {precisions.length > 0 && (
                  <Field>
                    <FieldLabel htmlFor="precision">Précision</FieldLabel>
                    <SimpleSelect
                      id="precision"
                      options={[
                        { value: SANS_PRECISION, label: "Aucune" },
                        ...precisions.map((t) => ({ value: t.id_type_item, label: t.libelle })),
                      ]}
                      value={precision || SANS_PRECISION}
                      onChange={(id) => choisirType(typeItem, id === SANS_PRECISION ? "" : id)}
                      disabled={verrouille}
                    />
                  </Field>
                )}
              </div>
            )}

            {carteGradee && (
              <div className="grid grid-cols-2 gap-4">
                <Controller
                  control={control}
                  name="id_gradation"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid || undefined}>
                      <FieldLabel htmlFor="id_gradation">Société</FieldLabel>
                      <SimpleSelect
                        id="id_gradation"
                        placeholder="Choisir"
                        options={catalogue.gradations.map((g) => ({ value: g.id_gradation, label: g.libelle }))}
                        value={field.value}
                        onChange={(id) => {
                          field.onChange(id);
                          // Le label dépend de la société : on le retire en changeant de société.
                          setValue("label_gradation", null);
                        }}
                        disabled={verrouille}
                        invalid={fieldState.invalid}
                      />
                      <FieldError errors={[fieldState.error]} />
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="note_gradation"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid || undefined}>
                      <FieldLabel htmlFor="note_gradation">Note sur 10</FieldLabel>
                      <SimpleSelect
                        id="note_gradation"
                        placeholder="Choisir"
                        options={NOTE_OPTIONS}
                        value={field.value === null ? "" : String(field.value)}
                        onChange={(v) => field.onChange(v === "" ? null : Number(v))}
                        disabled={verrouille}
                        invalid={fieldState.invalid}
                      />
                      <FieldError errors={[fieldState.error]} />
                    </Field>
                  )}
                />
                {avecLabel && (
                  <Controller
                    control={control}
                    name="label_gradation"
                    render={({ field }) => (
                      <Field className="col-span-2 sm:col-span-1">
                        <FieldLabel htmlFor="label_gradation">Label</FieldLabel>
                        <SimpleSelect
                          id="label_gradation"
                          options={LABEL_OPTIONS}
                          value={field.value ?? SANS_LABEL}
                          onChange={(v) => field.onChange(v === SANS_LABEL ? null : (v as LabelGradation))}
                          disabled={verrouille}
                        />
                      </Field>
                    )}
                  />
                )}
              </div>
            )}

            <Field className={estRandom ? "hidden" : undefined}>
              <FieldLabel htmlFor="id_serie">Série (facultatif)</FieldLabel>
              <Controller
                control={control}
                name="id_serie"
                render={({ field }) => (
                  <SerieCombobox
                    id="id_serie"
                    series={series}
                    blocs={catalogue.blocs}
                    value={field.value}
                    onChange={choisirSerie}
                    disabled={verrouille}
                  />
                )}
              />
            </Field>

            <div hidden={produitImplicite || estRandom}>
              <Controller
                control={control}
                name="id_produit"
                render={({ fieldState }) => (
                  <Field data-invalid={fieldState.invalid || undefined}>
                    <div className="flex items-center justify-between gap-2">
                      <FieldLabel htmlFor="id_produit">{estAutre ? "Article" : "Produit"}</FieldLabel>
                      {typeItem && !verrouille && !nomLibreRequis && !estAutre && (
                        <Button type="button" variant="link" size="xs" className="h-auto px-0" onClick={() => setDialogOuvert(true)}>
                          <PlusIcon />
                          Nouveau produit
                        </Button>
                      )}
                    </div>
                    <ProduitCombobox
                      id="id_produit"
                      produits={produitsDuType}
                      value={produitChoisi}
                      onChange={choisirProduit}
                      onInputChange={setRecherche}
                      disabled={!typeItem || verrouille}
                      invalid={fieldState.invalid}
                      placeholder={
                        !typeItem ? "Choisis d'abord un type" : estAutre ? "Rechercher ou écrire un article" : "Rechercher un produit"
                      }
                      libre={estAutre}
                      effacable={produitChoisi !== null || recherche.trim() !== ""}
                      ajoutLibre={proposerTexteLibre ? { texte: texteLibre, onAjouter: utiliserTexteLibre, pending: creationLibre } : null}
                    />
                    {proposerTexteLibre && (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="h-11 justify-start md:h-9"
                        onClick={utiliserTexteLibre}
                        disabled={creationLibre}
                      >
                        {creationLibre ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
                        <span className="truncate">Utiliser « {texteLibre} »</span>
                      </Button>
                    )}
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </div>

            {nomLibreRequis && (
              <TextField
                control={control}
                name="nom_libre"
                label={estRandom ? "Nom de l'objet" : "Nom de la carte"}
                placeholder={estRandom ? "Ex. Vélo enfant" : "Ex. Dracaufeu ex 199/165"}
                description="Même nom à l'achat et à la vente pour les lier."
                maxLength={120}
                disabled={verrouille}
                effacable
              />
            )}

            {/* La photo en dernier : le catalogue a besoin de la série, et cherche avec le nom. */}
            {typeItem && (
              <PhotoField
                value={imageUrl}
                onChange={choisirPhoto}
                perso={photo}
                photoProduit={produitChoisi?.image_url ?? null}
                idSerie={idSerieEffective}
                serieNom={catalogue.series.find((s) => s.id_serie === idSerieEffective)?.nom ?? null}
                sansCatalogue={estRandom}
                genre={estCarte ? "carte" : "scelle"}
                langue={langue}
                // Le premier mot du nom de la carte (ex. « Dracaufeu ») suffit à la retrouver.
                rechercheInitiale={estCarte ? (nomLibre.trim().split(/\s+/)[0] ?? "") : ""}
                // Achat d'une carte : photo de l'avant et du dos.
                dos={estCarte && type === "achat" ? photoDos : undefined}
              />
            )}
          </div>
        </>
      )}

      <div className={cn("flex flex-col gap-5", !visible(2) && "hidden")}>
        {(enEtapes || courte) && produitChoisi && (
          <ArticleVendu
            nom={nomLibre.trim() || produitChoisi.nom}
            details={[
              catalogue.series.find((s) => s.id_serie === idSerieEffective)?.nom,
              libelleGradation({
                gradation_libelle: catalogue.gradations.find((g) => g.id_gradation === idGradation)?.libelle ?? null,
                note_gradation: noteGradation,
                label_gradation: labelGradation,
              }),
            ]}
            flux={flux}
            langue={langue}
            photo={photo.apercu ?? imageUrl ?? produitChoisi.image_url}
            onModifier={() => (enEtapes ? allerA(1) : setDeplie(true))}
          />
        )}

        {choixProvenance && (
          <Field>
            <FieldLabel>Provenance</FieldLabel>
            <SegmentedControl
              label="Provenance de la carte"
              options={PROVENANCE_OPTIONS}
              value={ouverteBooster ? "booster" : "achetee"}
              onChange={choisirProvenance}
            />
          </Field>
        )}

        {type === "achat" && flux === "collection" && estCarte && (
          <Controller
            control={control}
            name="afficher_collection"
            render={({ field }) => (
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p id="afficher_collection" className="text-sm font-medium">
                    Afficher dans la collection
                  </p>
                  <p id="afficher_collection-aide" className="text-sm text-muted-foreground">
                    Sinon, elle est seulement dans l&apos;onglet Set.
                  </p>
                </div>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  aria-labelledby="afficher_collection"
                  aria-describedby="afficher_collection-aide"
                />
              </div>
            )}
          />
        )}

        {ouverteBooster ? (
          <>
            <div className="grid grid-cols-2 gap-4">
              {champQuantite}
              {champDate}
            </div>
            {booster && idSerie === defaultValues.id_serie ? (
              <Field data-disabled>
                <FieldLabel htmlFor="prix_booster">Prix automatique</FieldLabel>
                <Input id="prix_booster" value={formatEuro(booster.prix)} disabled readOnly />
                <p className="text-sm text-muted-foreground">{texteCalcul(booster)}</p>
              </Field>
            ) : (
              <p className="text-sm text-muted-foreground">
                Prix calculé tout seul, avec ce que tu as ouvert. S&apos;il manque, choisis l&apos;article ouvert sur la fiche de la carte.
              </p>
            )}
            {champGradation}
          </>
        ) : (
          <>
            <div className={sansQuantite ? undefined : "grid grid-cols-2 gap-4"}>
              <NumberField
                control={control}
                name="prix_unitaire"
                label={sansQuantite ? "Prix de vente" : gradationPayee ? "Prix de la carte" : "Prix unitaire"}
                decimal
                suffix="€"
                placeholder="0,00"
              />
              {champGradation}
              {!sansQuantite && !gradationPayee && champQuantite}
            </div>

            {gradationPayee && (
              <div className="grid grid-cols-2 gap-4">
                {champQuantite}
                {champDate}
              </div>
            )}
            <div className={gradationPayee ? undefined : "grid grid-cols-2 gap-4"}>
              {!gradationPayee && champDate}
              <Field data-invalid={Boolean(errors.id_source) || undefined}>
                <FieldLabel htmlFor="id_source">Source</FieldLabel>
                <SourceCombobox id="id_source" source={source} invalid={Boolean(errors.id_source)} />
                <FieldError errors={[errors.id_source]} />
              </Field>
            </div>

            {/* En étapes, le total est sur le bouton : le détail seulement s'il faut calculer. */}
            {!sansQuantite && (!enEtapes || gradationPayee || quantite > 1) && (
              <p className="text-sm text-muted-foreground">
                Total :{" "}
                <span className="font-medium text-foreground tabular-nums">{total === null ? "—" : formatEuro(total)}</span>
                {gradationPayee && " (carte + gradation)"}
              </p>
            )}
          </>
        )}

        {type === "vente" && (
          <LiensPanel
            criteres={{
              flux,
              id_produit: idProduit,
              nom_libre: nomLibre,
              id_gradation: carteGradee ? idGradation : "",
              note_gradation: carteGradee ? noteGradation : null,
              label_gradation: carteGradee && avecLabel ? labelGradation : null,
              langue,
              id_serie: idSerieEffective,
              date_operation: dateOperation,
              id_vente: enModification ? mode.id : undefined,
            }}
            nomLibreRequis={nomLibreRequis}
            gradationManquante={carteGradee && (!idGradation || noteGradation === null)}
            quantite={quantite}
            prixUnitaire={prixUnitaire}
            liens={liens}
            onChange={changerLiens}
            error={form.formState.errors.liens?.message ?? form.formState.errors.liens?.root?.message}
            initialementManuel={enModification}
            obligatoire={lienObligatoire}
            bloque={lienManquant}
          />
        )}
      </div>

      {enEtapes ? (
        <div className="flex gap-3">
          {etape > 0 && (
            <Button type="button" variant="outline" size="lg" className="h-12 w-14 shrink-0" aria-label="Étape précédente" onClick={() => allerA(etape - 1)}>
              <ChevronLeftIcon />
            </Button>
          )}
          {/* key : deux touches rapides sur « Suivant » n'enregistrent jamais. */}
          {etape === 2 ? (
            <SubmitButton key="enregistrer" variant="or" pending={pending || photo.preparation || photoDos.preparation}>
              {total === null || ouverteBooster ? "Enregistrer" : `Enregistrer · ${formatEuro(total)}`}
            </SubmitButton>
          ) : (
            (etape === 1 || estRandom || typeItem) && (
              <Button key="suivant" type="button" variant="or" size="lg" className="h-12 flex-1" onClick={suivant} disabled={verification}>
                {verification && <Loader2Icon className="animate-spin" />}
                Suivant
              </Button>
            )
          )}
        </div>
      ) : (
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button type="button" variant="outline" size="lg" className="h-11 sm:w-40" onClick={() => revenir(router, "/historique")}>
            Annuler
          </Button>
          <div className="flex-1">
            <SubmitButton pending={pending || photo.preparation || photoDos.preparation}>{enModification ? "Enregistrer les modifications" : "Enregistrer"}</SubmitButton>
          </div>
        </div>
      )}

      <ProduitDialog
        open={dialogOuvert}
        onOpenChange={setDialogOuvert}
        catalogue={{ ...catalogue, series }}
        defaultNom={produitChoisi ? "" : recherche}
        defaultTypeItem={typeItem}
        defaultPrecision={precision}
        defaultSerie={idSerie}
        onCreated={produitCree}
      />
    </form>
  );
}
