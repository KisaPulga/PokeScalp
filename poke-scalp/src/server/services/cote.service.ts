import "server-only";
import type { Cote, PointValeur } from "@/lib/cote";
import { aujourdhuiParis } from "@/lib/stats";
import { etatCotesSchema, type EtatCotes } from "@/schemas/cote.schema";
import { BusinessError, DB_ERROR, throwIfDbError } from "../error";
import { coteRepository } from "../repositories/cote.repository";
import { estAdmin } from "./admin.service";

const nombre = (v: number | null) => (v === null ? null : Number(v));

export const coteService = {
  // Prix de mes articles en stock (id de l'achat -> cote). Le stock doit rester utilisable sans les prix :
  // si leur lecture échoue, on journalise seulement.
  async mesCotes(): Promise<Map<string, Cote>> {
    const { data, error } = await coteRepository.mesCotes();
    if (error) console.error(`Prix illisibles (${error.code}) : ${error.message}`);
    return new Map(
      (data ?? []).map(({ id_operation, ...c }) => [
        id_operation,
        {
          ...c,
          prix: nombre(c.prix),
          prix_fr: nombre(c.prix_fr),
          tendance: nombre(c.tendance),
          ebay_fr: nombre(c.ebay_fr),
          estimation: nombre(c.estimation),
        },
      ])
    );
  },

  // Courbe de la collection, un point par jour où sa valeur change, jusqu'à aujourd'hui.
  async valeurCollection(): Promise<PointValeur[]> {
    const { data, error } = await coteRepository.valeurCollection();
    if (error) console.error(`Valeur de la collection illisible (${error.code}) : ${error.message}`);
    const aujourdhui = aujourdhuiParis();
    const points = (data ?? [])
      .map((p) => ({ ...p, valeur: Number(p.valeur), achat: Number(p.achat), ouvert: Number(p.ouvert) }))
      .filter((p) => p.jour <= aujourdhui);
    const dernier = points.at(-1);
    if (dernier && dernier.jour < aujourdhui) points.push({ ...dernier, jour: aujourdhui });
    return points;
  },

  async estimer(idOperation: string, valeur: number): Promise<void> {
    const { error } = await coteRepository.estimer(idOperation, valeur, aujourdhuiParis());
    throwIfDbError(error, { [DB_ERROR.INSUFFICIENT_PRIVILEGE]: "Seule une de tes cartes gradées peut être estimée." });
  },

  // Prix visés (id de l'achat -> prix à l'unité). Comme les prix du marché, leur panne ne bloque pas le stock.
  async prixVises(): Promise<Map<string, number>> {
    const { data, error } = await coteRepository.prixVises();
    if (error) console.error(`Prix visés illisibles (${error.code}) : ${error.message}`);
    return new Map((data ?? []).map((p) => [p.id_operation, Number(p.valeur)]));
  },

  async viser(ids: string[], valeur: number | null): Promise<void> {
    const { error } = await coteRepository.viser(ids, valeur);
    throwIfDbError(error, { [DB_ERROR.INSUFFICIENT_PRIVILEGE]: "Seul un de tes achats peut avoir un prix visé." });
  },

  // null : les tables des prix ne sont pas encore installées.
  async etat(): Promise<EtatCotes | null> {
    const { data, error } = await coteRepository.etat();
    if (error) {
      console.error(`État des prix illisible (${error.code}) : ${error.message}`);
      return null;
    }
    return etatCotesSchema.parse(data);
  },

  // Le jeton n'est lisible qu'ici, à sa création. L'ancien ne marche plus.
  async creerJeton(): Promise<string> {
    if (!(await estAdmin())) throw new BusinessError("Réservé aux administrateurs.");
    const { data, error } = await coteRepository.creerJeton();
    throwIfDbError(error);
    return data!;
  },
};
