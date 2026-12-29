"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { FormAlert } from "@/components/forms/form-alert";
import { NumberField } from "@/components/forms/number-field";
import { SelectField, SimpleSelect } from "@/components/forms/select-field";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { Scanner } from "@/components/scan/scanner";
import { SegmentedControl } from "@/components/segmented";
import { useActionForm } from "@/hooks/use-action-form";
import { usePhotoPerso } from "@/hooks/use-photo-perso";
import { type Lien, totalLie } from "@/lib/fifo";
import { aujourdhui, formatEuro } from "@/lib/format";
import { LABELS_GRADATION, NOTES_GRADATION, formatNote, type LabelGradation, libelleGradation } from "@/lib/gradation";
import { FLUX_LABEL, SOURCE_BOOSTER, TYPE_AUTRE, TYPE_LABEL, TYPE_RANDOM } from "@/lib/labels";
import { type Langue, memesExtensions, seriesDeLangue } from "@/lib/langue";
import { PHOTO_AVANT, PHOTO_DOS, type PhotoCatalogue, nomDeCarte } from "@/lib/photo";
import { type CalculBooster, texteCalcul } from "@/lib/prix-booster";
import { revenir } from "@/lib/parcours";
import { avecRedirection } from "@/lib/redirection";
import type { CarteScannee } from "@/lib/scan";
import { produitParDefaut, produitsPourSerie } from "@/lib/produit";
import { decomposerType, precisionsDe, produitCorrespond, typesPrincipaux } from "@/lib/type-item";
import { createOperationAction, createProduitAction, updateOperationAction } from "@/server/actions/operation.action";
import { FLUX, TYPES_OPERATION, operationSchema, type OperationValues } from "@/schemas/operation.schema";
import type { Catalogue, ProduitOption } from "@/server/services/catalogue.service";
import { ArticleVendu } from "./article-vendu";
import { LangueField } from "./langue-field";
import { LiensPanel } from "./liens-panel";
import { PhotoField } from "./photo-field";
import { ProduitCombobox, produitLabel } from "./produit-combobox";
import { ProduitDialog } from "./produit-dialog";
import { SerieCombobox } from "./serie-combobox";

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
const SANS_LABEL = "aucun";
const NOTE_OPTIONS = NOTES_GRADATION.map((n) => ({ value: String(n), label: formatNote(n) }));
const LABEL_OPTIONS = [{ value: SANS_LABEL, label: "Aucun" }, ...LABELS_GRADATION];
const TYPE_OPTIONS = TYPES_OPERATION.map((value) => ({ value, label: TYPE_LABEL[value] }));
type Provenance = "achetee" | "booster";
const PROVENANCE_OPTIONS = [
  { value: "achetee", label: "Achetée" },
  { value: "booster", label: "Ouverte d'un booster" },
] as const satisfies readonly { value: Provenance; label: string }[];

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
}) {
  const router = useRouter();
  const enModification = mode.kind === "modification";
  const verrouille = enModification && mode.achatVendu;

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

  const confirmer = () => toast.success(mode.kind === "creation" ? "Opération enregistrée" : "Opération modifiée");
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
      ),
    // Modification sans page de retour : on revient simplement en arrière.
    (id) => {
      confirmer();
      window.addEventListener("popstate", () => router.refresh(), { once: true });
      revenir(router, `/operations/${id}`);
    }
  );

  // Date du jour fixée côté navigateur (fuseau de l'utilisateur, pas celui du serveur).
  useEffect(() => {
    if (!form.getValues("date_operation")) setValue("date_operation", aujourdhui());
  }, [form, setValue]);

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
  const choisirProvenance = (provenance: Provenance) => {
    const booster = provenance === "booster";
    setValue("prix_unitaire", booster ? 0 : NaN, { shouldValidate: booster });
    setValue("id_source", booster ? (sourceBooster?.id_source ?? "") : "", { shouldValidate: booster });
    // Carte tirée d'un booster : par défaut seulement dans le Set ; achetée : affichée dans la collection.
    setValue("afficher_collection", !booster);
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

  // Article « Autre » écrit mais pas encore ajouté : on l'ajoute avant d'enregistrer l'opération.
  const envoyer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (proposerTexteLibre && !idProduit) {
      const result = await createProduitAction({ nom: texteLibre, id_type_item: typeItem, id_serie: idSerie || null });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      produitCree(result.data, true);
    }
    if (lienObligatoire && totalLie(liens) !== quantite) {
      setLienManquant(true);
      // Les autres erreurs (prix, source...) s'affichent en même temps.
      await form.trigger();
      return;
    }
    await onSubmit(e);
  };

  const changerLiens = useCallback((l: Lien[]) => setValue("liens", l, { shouldValidate: false }), [setValue]);

  return (
    <form noValidate onSubmit={envoyer} className="flex max-w-2xl flex-col gap-5">
      {formError && <FormAlert>{formError}</FormAlert>}

      {scan && !estRandom && carteGenerique && <Scanner onCarte={remplirCarte} />}

      {courte && produitChoisi && (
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
          photo={imageUrl ?? produitChoisi.image_url}
          onModifier={() => setDeplie(true)}
        />
      )}

      {!courte && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel>Type d&apos;opération</FieldLabel>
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
              <FieldLabel>Flux</FieldLabel>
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
              Cet achat est déjà lié à des ventes : son flux, son produit, son nom, sa gradation, sa langue et sa série ne
              peuvent plus changer.
            </p>
          )}

          <div hidden={estRandom} className={estRandom ? undefined : "grid gap-4 sm:grid-cols-2"}>
            <Field>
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
            {precisions.length > 0 && (
              <Field>
                <FieldLabel htmlFor="precision">Précision (facultatif)</FieldLabel>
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

          {typeItem && !estAutre && !estRandom && (
            <LangueField value={langue} onChange={choisirLangue} disabled={verrouille} />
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
              description="Un achat et une vente sont liés seulement si le nom est identique."
              maxLength={120}
              disabled={verrouille}
              effacable
            />
          )}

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

          {estCarte && (
            <FieldSet className="gap-3">
              <FieldLegend variant="label">État de la carte</FieldLegend>
              <Controller
                control={control}
                name="gradee"
                render={({ field }) => (
                  <RadioGroup
                    value={field.value ? "gradee" : "loose"}
                    onValueChange={(v) => {
                      const estGradee = v === "gradee";
                      field.onChange(estGradee);
                      if (!estGradee) {
                        setValue("id_gradation", "", { shouldValidate: true });
                        setValue("note_gradation", null, { shouldValidate: true });
                        setValue("label_gradation", null);
                      }
                    }}
                    disabled={verrouille}
                    className="flex gap-6"
                  >
                    <Field orientation="horizontal" className="w-auto">
                      <RadioGroupItem value="loose" id="carte-loose" />
                      <FieldLabel htmlFor="carte-loose" className="font-normal">
                        Loose (non gradée)
                      </FieldLabel>
                    </Field>
                    <Field orientation="horizontal" className="w-auto">
                      <RadioGroupItem value="gradee" id="carte-gradee" />
                      <FieldLabel htmlFor="carte-gradee" className="font-normal">
                        Gradée
                      </FieldLabel>
                    </Field>
                  </RadioGroup>
                )}
              />
              {gradee && (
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
                  {type === "achat" && (
                    <div className="col-span-2 sm:col-span-1">
                      <NumberField
                        control={control}
                        name="prix_gradation"
                        label="Prix de la gradation"
                        decimal
                        suffix="€"
                        placeholder="0,00"
                        description="Ajouté au prix de la carte."
                      />
                    </div>
                  )}
                </div>
              )}
            </FieldSet>
          )}

        </>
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
            <Field orientation="horizontal" className="items-start gap-3">
              <input
                id="afficher_collection"
                type="checkbox"
                checked={field.value}
                onChange={(e) => field.onChange(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <div className="flex flex-col gap-0.5">
                <FieldLabel htmlFor="afficher_collection">Afficher dans la collection ?</FieldLabel>
                <p className="text-sm text-muted-foreground">
                  Décochée : la carte compte dans l&apos;onglet Set de l&apos;extension, mais n&apos;apparaît pas dans ton stock
                  Collection.
                </p>
              </div>
            </Field>
          )}
        />
      )}

      {ouverteBooster ? (
        <>
          <div className="grid grid-cols-2 gap-4">
            <NumberField control={control} name="quantite" label="Quantité" placeholder="1" />
            <TextField control={control} name="date_operation" label="Date" type="date" />
          </div>
          {booster && idSerie === defaultValues.id_serie ? (
            <Field data-disabled>
              <FieldLabel htmlFor="prix_booster">Prix automatique</FieldLabel>
              <Input id="prix_booster" value={formatEuro(booster.prix)} disabled readOnly />
              <p className="text-sm text-muted-foreground">{texteCalcul(booster)}</p>
            </Field>
          ) : (
            <p className="text-sm text-muted-foreground">
              Prix automatique : ce que tu as ouvert dans l&apos;extension, divisé par tes cartes de booster. Il
              s&apos;affiche à partir de 5 cartes notées par article ouvert ; avant, choisis l&apos;article sur la fiche de la carte.
              Pareil si tu n&apos;as rien ouvert dans l&apos;extension.
            </p>
          )}
        </>
      ) : (
        <>
          <div className={sansQuantite ? undefined : "grid grid-cols-2 gap-4"}>
            {!sansQuantite && <NumberField control={control} name="quantite" label="Quantité" placeholder="1" />}
            <NumberField
              control={control}
              name="prix_unitaire"
              label={sansQuantite ? "Prix de vente" : "Prix unitaire"}
              decimal
              suffix="€"
              placeholder="0,00"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField control={control} name="date_operation" label="Date" type="date" />
            <SelectField control={control} name="id_source" label="Source" placeholder="Choisir" options={sourceOptions} />
          </div>

          {!sansQuantite && (
            <p className="text-sm text-muted-foreground">
              Total :{" "}
              <span className="font-medium text-foreground tabular-nums">{total === null ? "—" : formatEuro(total)}</span>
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

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Button type="button" variant="outline" size="lg" className="h-11 sm:w-40" onClick={() => revenir(router, "/historique")}>
          Annuler
        </Button>
        <div className="flex-1">
          <SubmitButton pending={pending || photo.preparation || photoDos.preparation}>{enModification ? "Enregistrer les modifications" : "Enregistrer"}</SubmitButton>
        </div>
      </div>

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
