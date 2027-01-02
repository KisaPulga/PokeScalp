import { Suspense } from "react";
import { z } from "zod";
import { Skeleton } from "@/components/ui/skeleton";
import { NouvelleVisite } from "@/components/forms/nouvelle-visite";
import { OperationForm } from "@/components/operations/operation-form";
import { estNoteValide } from "@/lib/gradation";
import { LANGUES, langueDeSerie } from "@/lib/langue";
import { SOURCE_BOOSTER, TYPE_RANDOM } from "@/lib/labels";
import { estPhotoValide } from "@/lib/photo";
import { cheminRetour } from "@/lib/url";
import { FLUX, TYPES_OPERATION, type OperationValues } from "@/schemas/operation.schema";
import { lireCatalogue, lireProfil } from "@/server/lectures";
import { scanService } from "@/server/services/scan.service";
import { requireUser } from "@/server/services/user.service";

// Pré-remplissage facultatif depuis l'URL (ex. bouton "Vendre" du stock).
const prefillSchema = z.object({
  type: z.enum(TYPES_OPERATION).catch("achat"),
  flux: z.enum(FLUX).catch("scalp"),
  produit: z.uuid().optional().catch(undefined),
  nom: z.string().trim().max(120).catch(""),
  gradation: z.uuid().optional().catch(undefined),
  note: z.coerce.number().refine(estNoteValide).optional().catch(undefined),
  label: z.enum(["gold", "black"]).optional().catch(undefined),
  langue: z.enum(LANGUES).catch("fr"),
  serie: z.uuid().optional().catch(undefined),
  image: z.string().refine(estPhotoValide).optional().catch(undefined),
  // Depuis l'onglet « Set » : une carte (le produit générique « Carte » est choisi d'office).
  carte: z.literal("1").optional().catch(undefined),
  // Ajout rapide depuis l'onglet « Set » : prix unitaire (ex. 0) et source par son nom (ex. Autre).
  prix: z.coerce.number().min(0).max(99_999_999.99).optional().catch(undefined),
  source: z.string().trim().max(50).optional().catch(undefined),
  // Bouton « Vendre » du stock : articles en stock (un seul : la quantité n'est pas demandée).
  stock: z.coerce.number().int().min(1).optional().catch(undefined),
  // Page où revenir après l'enregistrement (ex. l'extension d'où vient la carte).
  retour: z.string().optional().catch(undefined),
});

export default function NouvelleOperationPage({ searchParams }: PageProps<"/operations/nouvelle">) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] w-full max-w-2xl rounded-xl" />}>
      <Formulaire searchParams={searchParams} />
    </Suspense>
  );
}

async function Formulaire({ searchParams }: Pick<PageProps<"/operations/nouvelle">, "searchParams">) {
  const user = await requireUser();
  const [catalogue, { random_actif: randomActif }, demande] = await Promise.all([
    lireCatalogue(),
    lireProfil(user.id),
    searchParams.then((p) => prefillSchema.parse(p)),
  ]);
  const prefill = demande.flux === "random" && !randomActif ? { ...demande, flux: "scalp" as const } : demande;
  const typeRandom = catalogue.types.find((t) => t.libelle === TYPE_RANDOM)?.id_type_item;
  const typesCarte = new Set(
    catalogue.types.filter((t) => t.nom_libre_requis && t.id_type_item !== typeRandom).map((t) => t.id_type_item)
  );
  // Random : toujours le produit générique.
  const produit =
    prefill.flux === "random"
      ? catalogue.produits.find((p) => p.id_type_item === typeRandom)
      : prefill.produit
        ? catalogue.produits.find((p) => p.id_produit === prefill.produit && p.id_type_item !== typeRandom)
        : prefill.carte
          ? catalogue.produits.find((p) => typesCarte.has(p.id_type_item) && p.statut === "approved")
          : undefined;
  const gradation = catalogue.gradations.find((g) => g.id_gradation === prefill.gradation);
  const serie = catalogue.series.find((s) => s.id_serie === prefill.serie);
  const source = prefill.source
    ? catalogue.sources.find((s) => s.libelle.toLowerCase() === prefill.source?.toLowerCase())
    : undefined;

  // « Vendre » depuis un article : il est déjà connu, la fiche ne demande que la vente.
  const nomRequis = catalogue.types.find((t) => t.id_type_item === produit?.id_type_item)?.nom_libre_requis ?? false;
  const venteRapide = prefill.type === "vente" && produit !== undefined && (!nomRequis || prefill.nom !== "");

  const retour = cheminRetour(prefill.retour);
  const depuisSet = prefill.type === "achat" && prefill.carte !== undefined && retour?.startsWith("/blocs/") === true;

  const defaultValues: OperationValues = {
    type_operation: prefill.type,
    flux: prefill.flux,
    id_produit: produit?.id_produit ?? "",
    nom_libre: prefill.nom,
    gradee: gradation !== undefined,
    id_gradation: gradation?.id_gradation ?? "",
    note_gradation: gradation ? (prefill.note ?? null) : null,
    label_gradation: gradation?.avec_label ? (prefill.label ?? null) : null,
    langue: langueDeSerie(serie, prefill.langue),
    id_serie: serie?.id_serie ?? "",
    image_url: prefill.image ?? null,
    photo_perso: null,
    photo_perso_dos: null,
    // Ajout depuis l'onglet Set (source déjà choisie) : seulement dans le Set, sauf si on coche « Afficher dans la
    // collection ». Avec le bouton « + » : toujours affichée.
    afficher_collection: source?.libelle !== SOURCE_BOOSTER,
    quantite: 1,
    prix_unitaire: prefill.prix ?? NaN,
    prix_gradation: 0,
    date_operation: "",
    id_source: source?.id_source ?? "",
    liens: [],
  };

  // Chaque nouvelle visite repart d'un formulaire vide (ou pré-rempli par l'adresse), jamais de la saisie
  // précédente ; key : un autre pré-remplissage (ex. "Vendre" depuis le stock) recrée aussi le formulaire.
  return (
    <NouvelleVisite>
      <OperationForm
        key={JSON.stringify(prefill)}
        catalogue={catalogue}
        randomActif={randomActif}
        mode={{ kind: "creation" }}
        defaultValues={defaultValues}
        retour={retour}
        venteRapide={venteRapide ? { unSeul: prefill.stock === 1 } : null}
        depuisSet={depuisSet}
        scan={!produit && scanService.actif()}
      />
    </NouvelleVisite>
  );
}
