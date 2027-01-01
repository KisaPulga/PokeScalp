import { z } from "zod";
import { PERIODES } from "@/lib/periode";
import { choixPeriodeSchema } from "./periode.schema";
import { LANGUES } from "@/lib/langue";
import { estNoteValide } from "@/lib/gradation";
import { PHOTO_PERSO, estPhotoValide } from "@/lib/photo";

const noteSchema = z.number().refine(estNoteValide, "Note entre 1 et 10, par demi-point");
const labelSchema = z.enum(["gold", "black"]);

// random : objets sans rapport avec Pokémon, si l'option est activée dans le profil.
export const FLUX = ["scalp", "collection", "random"] as const;
export const TYPES_OPERATION = ["achat", "vente"] as const;

export const lienSchema = z.object({
  id_operation_achat: z.uuid(),
  quantite: z.number().int().min(1),
});

const prixSchema = z
  .number({ error: "Indique un prix" })
  .min(0, "Le prix ne peut pas être négatif")
  .max(99_999_999.99, "Prix trop grand")
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "2 décimales maximum");

// Formulaire d'ajout / de modification d'une opération.
// Pour un achat, `liens` est ignoré.
export const operationSchema = z
  .object({
    type_operation: z.enum(TYPES_OPERATION),
    flux: z.enum(FLUX),
    id_produit: z.uuid({ error: "Choisis un produit" }),
    nom_libre: z.string().trim().max(120, "120 caractères maximum"),
    // Cartes : loose (non gradée) ou gradée par une société (PSA, CCC...).
    gradee: z.boolean(),
    id_gradation: z.union([z.uuid(), z.literal("")]),
    // Carte gradée : note sur 10 et Gold / Black Label (null = aucun).
    note_gradation: noteSchema.nullable(),
    label_gradation: labelSchema.nullable(),
    // Langue de l'article : le japonais a ses propres extensions.
    langue: z.enum(LANGUES),
    // Série / extension ("" = celle du produit, ou aucune).
    id_serie: z.union([z.uuid(), z.literal("")]),
    // Photo choisie (null = celle du produit).
    image_url: z.string().refine(estPhotoValide, "Photo non autorisée").nullable(),
    // Photo prise par l'utilisateur (chemin dans son dossier privé), prioritaire sur image_url.
    photo_perso: z.string().regex(PHOTO_PERSO, "Photo invalide").nullable(),
    // Achat d'une carte : photo du dos (la photo ci-dessus est celle de l'avant).
    photo_perso_dos: z.string().regex(PHOTO_PERSO, "Photo invalide").nullable(),
    // Achat d'une carte en Collection : décochée = gardée seulement pour le Set, pas dans le stock Collection.
    afficher_collection: z.boolean(),
    quantite: z
      .number({ error: "Indique une quantité" })
      .int("Nombre entier attendu")
      .min(1, "Au moins 1")
      .max(100_000, "Quantité trop grande"),
    prix_unitaire: prixSchema,
    // Achat d'une carte gradée : prix de la gradation, ajouté au prix unitaire à l'enregistrement.
    prix_gradation: z
      .number({ error: "Indique le prix de la gradation (0 si aucun)" })
      .min(0, "Le prix ne peut pas être négatif")
      .max(99_999_999.99, "Prix trop grand")
      .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "2 décimales maximum"),
    date_operation: z.iso.date("Date invalide"),
    id_source: z.uuid({ error: "Choisis une source" }),
    liens: z.array(lienSchema),
  })
  .superRefine((data, ctx) => {
    if (data.gradee && !data.id_gradation) {
      ctx.addIssue({ code: "custom", path: ["id_gradation"], message: "Choisis la société de gradation" });
    }
    if (data.gradee && data.note_gradation === null) {
      ctx.addIssue({ code: "custom", path: ["note_gradation"], message: "Choisis la note" });
    }
    if (data.type_operation !== "vente") return;
    const ids = new Set(data.liens.map((l) => l.id_operation_achat));
    if (ids.size !== data.liens.length) {
      ctx.addIssue({ code: "custom", path: ["liens"], message: "Un achat est lié deux fois" });
    }
    const total = data.liens.reduce((sum, l) => sum + l.quantite, 0);
    if (Number.isInteger(data.quantite) && total > data.quantite) {
      ctx.addIssue({
        code: "custom",
        path: ["liens"],
        message: `Trop d'articles liés : ${total} pour ${data.quantite} vendu(s)`,
      });
    }
  });

export type OperationInput = z.input<typeof operationSchema>;
export type OperationValues = z.output<typeof operationSchema>;

// Vente de plusieurs articles du stock d'un coup : même date et même source, une vente par article.
export const MAX_SELECTION = 100;
export const ventesSchema = z
  .object({
    date_operation: z.iso.date("Date invalide"),
    id_source: z.uuid({ error: "Choisis une source" }),
    ventes: z
      .array(z.object({ prix_unitaire: prixSchema, liens: z.array(lienSchema).min(1).max(500) }))
      .min(1, "Aucun article à vendre")
      .max(MAX_SELECTION, `${MAX_SELECTION} articles maximum à la fois`),
  })
  .refine(({ ventes }) => {
    const ids = ventes.flatMap((v) => v.liens.map((l) => l.id_operation_achat));
    return new Set(ids).size === ids.length;
  }, "Un achat est lié deux fois");

export type VentesInput = z.input<typeof ventesSchema>;

// Recherche des achats qu'une vente peut utiliser.
export const achatsDisponiblesSchema = z.object({
  flux: z.enum(FLUX),
  id_produit: z.uuid(),
  nom_libre: z.string().trim().max(120),
  // "" = carte loose (ignoré pour les autres produits).
  id_gradation: z.union([z.uuid(), z.literal("")]),
  note_gradation: noteSchema.nullable(),
  label_gradation: labelSchema.nullable(),
  langue: z.enum(LANGUES),
  // "" = celle du produit, ou aucune.
  id_serie: z.union([z.uuid(), z.literal("")]),
  date_operation: z.iso.date(),
  // En modification : la vente dont les liens actuels restent disponibles.
  id_vente: z.uuid().optional(),
});

export type AchatsDisponiblesInput = z.input<typeof achatsDisponiblesSchema>;

// Ouvrir des articles d'un achat (scellé / booster Collection) ; quantité négative = les remettre en stock.
export const ouvertureSchema = z.object({
  id_operation: z.uuid(),
  quantite: z
    .number()
    .int("Quantité invalide")
    .min(-10_000, "Quantité invalide")
    .max(10_000, "Quantité invalide")
    .refine((n) => n !== 0, "Quantité invalide"),
});

export type OuvertureInput = z.input<typeof ouvertureSchema>;

// Article ouvert dont viennent des cartes de booster (null : aucun).
export const lienOuvertureSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(100),
  id_ouverture: z.uuid().nullable(),
});

export type LienOuvertureInput = z.input<typeof lienOuvertureSchema>;

// « J'ai tout le set » : les cartes que l'utilisateur voyait comme manquantes (identifiants du catalogue).
export const setCompletSchema = z.object({
  id_serie: z.uuid(),
  cartes: z.array(z.string().min(1).max(100)).min(1, "Aucune carte à ajouter").max(2000),
});

export type SetCompletInput = z.input<typeof setCompletSchema>;

// Produit proposé par un utilisateur (créé "en attente").
export const produitSchema = z.object({
  nom: z.string().trim().min(1, "Nom obligatoire").max(120, "120 caractères maximum"),
  id_type_item: z.uuid({ error: "Choisis un type d'article" }),
  id_serie: z.uuid().nullable(),
});

export type ProduitInput = z.input<typeof produitSchema>;

// Source ajoutée par un utilisateur, pour lui seul.
export const sourceSchema = z.object({
  libelle: z.string().trim().min(1, "Nom obligatoire").max(50, "50 caractères maximum"),
});
export type SourceInput = z.output<typeof sourceSchema>;

// Filtres des listes (lus dans l'URL).
export const listeFiltresSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  flux: z.enum(["tout", ...FLUX]).catch("tout"),
  type: z.enum(["tout", ...TYPES_OPERATION]).catch("tout"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  // Historique : période (toutes les dates par défaut), et semaine / mois / année précis.
  periode: z.enum(PERIODES).catch("tout"),
  ...choixPeriodeSchema.shape,
});

export type ListeFiltres = z.output<typeof listeFiltresSchema>;
