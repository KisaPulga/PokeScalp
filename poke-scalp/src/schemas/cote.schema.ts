import { z } from "zod";

// Jeton de la mise à jour des prix, tel que créé par creer_jeton_cotes().
export const jetonCotesSchema = z.string().regex(/^psc_[0-9a-f]{64}$/);

// Réponse de articles_a_coter().
export const articlesACoterSchema = z.array(
  z.object({
    cle: z.string(),
    type: z.string(),
    sous_type: z.string().nullable(),
    produit: z.string(),
    nom: z.string().nullable(),
    langue: z.enum(["fr", "en", "ja"]),
    image: z.string().nullable(),
    prix_achat: z.number(),
    affiche: z.boolean(),
    serie: z
      .object({
        id_serie: z.string(),
        nom: z.string(),
        code: z.string().nullable(),
        japonaise: z.boolean(),
        valo_id: z.number().nullable(),
        tcgdex_id: z.string().nullable(),
        tcgdex_complement: z.string().nullable(),
        tcgplayer_group_id: z.number().nullable(),
        tcgplayer_complement: z.number().nullable(),
      })
      .nullable(),
    id_valo: z.string().nullable(),
    id_tcgdex: z.string().nullable(),
    tendance: z.number().nullable(),
    valo_cherche_le: z.string().nullable(),
    valo_releve_le: z.string().nullable(),
    tcgdex_releve_le: z.string().nullable(),
  })
);
export type ArticleACoter = z.output<typeof articlesACoterSchema>[number];

// Réponse de etat_cotes().
export const etatCotesSchema = z.object({
  jeton_cree_le: z.string().nullable(),
  dernier_releve: z.string().nullable(),
  avec_prix: z.number(),
  suivis: z.number(),
});
export type EtatCotes = z.output<typeof etatCotesSchema>;

// Prix visé d'un article, à l'unité : sur tous ses achats en stock. null = effacé.
export const prixViseSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(1000),
  valeur: z
    .number({ error: "Montant invalide" })
    .min(0.01, "Le prix visé doit être supérieur à 0")
    .max(999_999, "Montant trop grand")
    .nullable(),
});

// Valeur d'un article à l'unité, saisie à la main. null = effacée.
export const estimationSchema = z.object({
  id_operation: z.uuid(),
  valeur: z.number({ error: "Montant invalide" }).min(0, "Montant invalide").max(999_999, "Montant trop grand").nullable(),
});
