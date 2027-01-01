import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { enMemoire } from "../memoire";
import { catalogueRepository } from "../repositories/catalogue.repository";
import { BusinessError, DB_ERROR, throwIfDbError } from "../error";
import type { Enums, Tables } from "@/types/database.types";
import type { ProduitInput, SourceInput } from "@/schemas/operation.schema";

export type ProduitOption = {
  id_produit: string;
  nom: string;
  statut: Enums<"statut_produit">;
  id_type_item: string;
  id_serie: string | null;
  serie_libelle: string | null;
  // Photo du produit (reprise par les opérations sans photo).
  image_url: string | null;
};

// Ce que les listes du formulaire utilisent.
export type SerieOption = Pick<Tables<"serie">, "id_serie" | "nom" | "code" | "id_bloc" | "date_sortie" | "japonaise">;
export type BlocOption = Pick<Tables<"bloc">, "id_bloc" | "nom" | "ordre" | "en_cours">;

export type SourceOption = Pick<Tables<"source">, "id_source" | "libelle">;

export type Catalogue = {
  produits: ProduitOption[];
  types: Tables<"type_item">[];
  sources: SourceOption[];
  series: SerieOption[];
  blocs: BlocOption[];
  gradations: Tables<"gradation">[];
};

type ProduitRow = Omit<ProduitOption, "serie_libelle"> & { serie: { nom: string } | null };

function toOption({ serie, ...produit }: ProduitRow): ProduitOption {
  return { ...produit, serie_libelle: serie?.nom ?? null };
}

function lignes<T>({ data, error }: { data: T[] | null; error: PostgrestError | null }): T[] {
  throwIfDbError(error);
  return data ?? [];
}

// Références lisibles par tous les utilisateurs connectés : relues au plus toutes les 5 minutes, et dès qu'un admin
// les modifie. Les produits en attente et les sources ajoutées par un utilisateur (privés) n'y sont
// jamais.
const references = enMemoire(async () => {
  const [produits, types, sources, series, blocs, gradations] = await Promise.all([
    catalogueRepository.getProduitsValides(),
    catalogueRepository.getTypes(),
    catalogueRepository.getSources(),
    catalogueRepository.getSeries(),
    catalogueRepository.getBlocs(),
    catalogueRepository.getGradations(),
  ]);
  return {
    produits: lignes(produits).map(toOption),
    types: lignes(types),
    sources: lignes(sources),
    series: lignes(series),
    blocs: lignes(blocs),
    gradations: lignes(gradations),
  };
}, 5);

// Appeler requireUser() avant ces lectures : une donnée en mémoire ne repasse pas par la RLS.
export const catalogueService = {
  async getCatalogue(): Promise<Catalogue> {
    const [{ produits, types, sources, series, blocs, gradations }, nonValides, mesSources] = await Promise.all([
      references.get(),
      catalogueRepository.getProduitsNonValides(),
      catalogueRepository.getMesSources(),
    ]);
    const enAttente = lignes(nonValides).map(toOption);
    const ajoutees = lignes(mesSources);
    return {
      produits: enAttente.length > 0 ? [...produits, ...enAttente].sort((a, b) => a.nom.localeCompare(b.nom, "fr")) : produits,
      types,
      sources: ajoutees.length > 0 ? [...sources, ...ajoutees].sort((a, b) => a.libelle.localeCompare(b.libelle, "fr")) : sources,
      series: series.map(({ id_serie, nom, code, id_bloc, date_sortie, japonaise }) => ({
        id_serie,
        nom,
        code,
        id_bloc,
        date_sortie,
        japonaise,
      })),
      blocs: blocs.map(({ id_bloc, nom, ordre, en_cours }) => ({ id_bloc, nom, ordre, en_cours })),
      gradations,
    };
  },

  // Blocs et extensions (page Blocs).
  async getBlocsEtSeries() {
    const { blocs, series } = await references.get();
    return { blocs, series };
  },

  async getSerie(id: string) {
    const { blocs, series } = await references.get();
    const serie = series.find((s) => s.id_serie === id);
    return serie ? { ...serie, bloc: blocs.find((b) => b.id_bloc === serie.id_bloc) ?? null } : null;
  },

  // À appeler après toute modification du catalogue par un admin.
  oublierReferences() {
    references.vider();
  },

  // Produit visible par l'utilisateur, avec l'indication "nom de carte obligatoire".
  async getProduitPourOperation(id: string): Promise<{ id_serie: string | null; nom_libre_requis: boolean }> {
    // Produit validé déjà en mémoire : un aller-retour de moins à l'enregistrement (la base revérifie tout).
    const memoire = references.dejaLue();
    const connu = memoire?.produits.find((p) => p.id_produit === id);
    const type = connu && memoire?.types.find((t) => t.id_type_item === connu.id_type_item);
    if (connu && type) return { id_serie: connu.id_serie, nom_libre_requis: type.nom_libre_requis };

    const { data, error } = await catalogueRepository.getProduit(id);
    throwIfDbError(error);
    if (!data) throw new BusinessError("Produit introuvable", "id_produit");
    return { id_serie: data.id_serie, nom_libre_requis: data.type_item?.nom_libre_requis ?? false };
  },

  // Source absente de la liste : ajoutée pour l'utilisateur seul, ou celle qui porte déjà ce nom.
  async creerSource({ libelle }: SourceInput): Promise<SourceOption> {
    const { data, error } = await catalogueRepository.creerSource(libelle);
    throwIfDbError(error, { [DB_ERROR.UNIQUE_VIOLATION]: "Cette source existe déjà : choisis-la dans la liste." });
    return data!;
  },

  // Un utilisateur propose un produit : il est créé "en attente" (visible par lui seul et les admins).
  async proposerProduit(input: ProduitInput): Promise<ProduitOption> {
    const nom = input.nom.trim();
    const existant = await catalogueRepository.findProduit(nom, input.id_type_item, input.id_serie);
    throwIfDbError(existant.error);
    if (existant.data) {
      throw new BusinessError(`« ${existant.data.nom} » existe déjà : choisis-le dans la liste.`, "nom");
    }

    const { data, error } = await catalogueRepository.createProduit({
      nom,
      id_type_item: input.id_type_item,
      id_serie: input.id_serie,
      statut: "pending",
    });
    throwIfDbError(error, { [DB_ERROR.FOREIGN_KEY_VIOLATION]: "Type d'article ou série introuvable." });
    return toOption(data!);
  },
};
