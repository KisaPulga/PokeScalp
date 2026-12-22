import "server-only";
import { serieRepository } from "../repositories/serie.repository";
import { catalogueService } from "./catalogue.service";
import { DB_ERROR, throwIfDbError } from "../error";
import type { TablesInsert, TablesUpdate } from "@/types/database.types";

const messages = {
  [DB_ERROR.UNIQUE_VIOLATION]: "Cette série existe déjà.",
  [DB_ERROR.FOREIGN_KEY_VIOLATION]: "Cette série est utilisée par des produits.",
};

export const serieService = {
  async getAll() {
    const { data, error } = await serieRepository.getAll();
    throwIfDbError(error);
    return data ?? [];
  },
  async getById(id: string) {
    const { data, error } = await serieRepository.getById(id);
    throwIfDbError(error, messages);
    return data!;
  },
  async create(input: TablesInsert<"serie">) {
    const { data, error } = await serieRepository.create(input);
    throwIfDbError(error, messages);
    catalogueService.oublierReferences();
    return data!;
  },
  async update(id: string, input: TablesUpdate<"serie">) {
    const { data, error } = await serieRepository.update(id, input);
    throwIfDbError(error, messages);
    catalogueService.oublierReferences();
    return data!;
  },
  async delete(id: string) {
    const { data, error } = await serieRepository.delete(id);
    throwIfDbError(error, messages);
    catalogueService.oublierReferences();
    return data!;
  },
};
