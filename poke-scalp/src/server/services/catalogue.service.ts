import "server-only";
import { catalogueRepository } from "../repositories/catalogue.repository";
import { BusinessError, DB_ERROR, throwIfDbError } from "../error";
import type { Enums, Tables } from "@/types/database.types";
import type { ProduitInput } from "@/schemas/operation.schema";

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

export type Catalogue = {
  produits: ProduitOption[];
  types: Tables<"type_item">[];
  sources: Tables<"source">[];
  series: Tables<"serie">[];
  blocs: Tables<"bloc">[];
  gradations: Tables<"gradation">[];
};

type ProduitRow = Omit<ProduitOption, "serie_libelle"> & { serie: { nom: string } | null };

function toOption({ serie, ...produit }: ProduitRow): ProduitOption {
  return { ...produit, serie_libelle: serie?.nom ?? null };
}

export const catalogueService = {
  async getCatalogue(): Promise<Catalogue> {
    const [produits, types, sources, series, blocs, gradations] = await Promise.all([
      catalogueRepository.getProduits(),
      catalogueRepository.getTypes(),
      catalogueRepository.getSources(),
      catalogueRepository.getSeries(),
      catalogueRepository.getBlocs(),
      catalogueRepository.getGradations(),
    ]);
    throwIfDbError(produits.error);
    throwIfDbError(types.error);
    throwIfDbError(sources.error);
    throwIfDbError(series.error);
    throwIfDbError(blocs.error);
    throwIfDbError(gradations.error);
    return {
      produits: (produits.data ?? []).map(toOption),
      types: types.data ?? [],
      sources: sources.data ?? [],
      series: series.data ?? [],
      blocs: blocs.data ?? [],
      gradations: gradations.data ?? [],
    };
  },

  // Blocs et extensions (page Blocs).
  async getBlocsEtSeries() {
    const [blocs, series] = await Promise.all([catalogueRepository.getBlocs(), catalogueRepository.getSeries()]);
    throwIfDbError(blocs.error);
    throwIfDbError(series.error);
    return { blocs: blocs.data ?? [], series: series.data ?? [] };
  },

  async getSerie(id: string) {
    const { data, error } = await catalogueRepository.getSerie(id);
    throwIfDbError(error);
    return data;
  },

  // Produit visible par l'utilisateur, avec l'indication "nom de carte obligatoire".
  async getProduitPourOperation(id: string) {
    const { data, error } = await catalogueRepository.getProduit(id);
    throwIfDbError(error);
    if (!data) throw new BusinessError("Produit introuvable", "id_produit");
    return { ...data, nom_libre_requis: data.type_item?.nom_libre_requis ?? false };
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
