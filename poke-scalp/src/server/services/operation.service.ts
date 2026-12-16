import "server-only";
import { operationRepository } from "../repositories/operation.repository";
import { catalogueService } from "./catalogue.service";
import { photoPersoService } from "./photo-perso.service";
import { BusinessError, DB_ERROR, throwIfDbError } from "../error";
import { type AchatDisponible, arrondi } from "@/lib/fifo";
import { bornesPeriode, periodeChoisie, selectsPeriode } from "@/lib/periode";
import { aujourdhuiParis } from "@/lib/stats";
import { type LotStock, peutOuvrir } from "@/lib/stock";
import type { AchatsDisponiblesInput, ListeFiltres, OperationValues, OuvertureInput } from "@/schemas/operation.schema";
import type { Views } from "@/types/database.types";

export type OperationDetail = Views<"operation_detail">;

export const PAGE_SIZE = 20;

const messages = {
  [DB_ERROR.FOREIGN_KEY_VIOLATION]:
    "Cet achat est lié à des ventes : supprime d'abord ces ventes (ou retire leurs liens) avant de le supprimer.",
};

// Le nom libre et la gradation ne sont gardés que pour les produits qui les exigent (cartes).
async function normaliser(values: OperationValues) {
  const produit = await catalogueService.getProduitPourOperation(values.id_produit);
  const carte = produit.nom_libre_requis;
  const nomLibre = values.nom_libre.trim();
  if (carte && !nomLibre) {
    throw new BusinessError("Indique le nom de la carte", "nom_libre");
  }
  if (carte && values.gradee && !values.id_gradation) {
    throw new BusinessError("Choisis la société de gradation", "id_gradation");
  }
  if (carte && values.gradee && values.note_gradation === null) {
    throw new BusinessError("Choisis la note", "note_gradation");
  }
  const gradee = carte && values.gradee;
  const achatCarte = carte && values.type_operation === "achat";
  // Le prix de la gradation (achat d'une carte gradée) s'ajoute au prix de la carte.
  const prixGradation = gradee && values.type_operation === "achat" ? values.prix_gradation : 0;
  return {
    ...values,
    prix_unitaire: arrondi(values.prix_unitaire + prixGradation),
    prix_gradation: prixGradation,
    // Photo du dos : achat d'une carte uniquement.
    photo_perso_dos: achatCarte ? values.photo_perso_dos : null,
    // Masquer du stock : seulement une carte achetée en Collection.
    afficher_collection: achatCarte && values.flux === "collection" ? values.afficher_collection : true,
    nom_libre: carte ? nomLibre : null,
    // null = carte loose (ou produit qui n'est pas une carte).
    id_gradation: gradee ? values.id_gradation : null,
    note_gradation: gradee ? values.note_gradation : null,
    // La base vérifie que la société propose bien ce label.
    label_gradation: gradee ? values.label_gradation : null,
    // Sans série choisie : celle du produit (la base fait de même).
    id_serie: values.id_serie || produit.id_serie,
  };
}

function venteArgs(v: Awaited<ReturnType<typeof normaliser>>) {
  return {
    p_flux: v.flux,
    p_id_produit: v.id_produit,
    p_id_source: v.id_source,
    p_quantite: v.quantite,
    p_prix_unitaire: v.prix_unitaire,
    p_date_operation: v.date_operation,
    p_nom_libre: v.nom_libre,
    p_id_gradation: v.id_gradation,
    p_note_gradation: v.note_gradation,
    p_label_gradation: v.label_gradation,
    p_id_serie: v.id_serie,
    p_image_url: v.image_url,
    p_photo_perso: v.photo_perso,
    p_liens: v.liens,
  };
}

function achatData(v: Awaited<ReturnType<typeof normaliser>>) {
  return {
    flux: v.flux,
    id_produit: v.id_produit,
    id_source: v.id_source,
    quantite: v.quantite,
    prix_unitaire: v.prix_unitaire,
    date_operation: v.date_operation,
    nom_libre: v.nom_libre,
    id_gradation: v.id_gradation,
    note_gradation: v.note_gradation,
    label_gradation: v.label_gradation,
    id_serie: v.id_serie,
    image_url: v.image_url,
    photo_perso: v.photo_perso,
    prix_gradation: v.prix_gradation,
    photo_perso_dos: v.photo_perso_dos,
    afficher_collection: v.afficher_collection,
  };
}

// Photos de l'utilisateur envoyées mais pas gardées (remplacées, retirées ou plus utilisées) : supprimées.
async function supprimerPhotosInutiles(avant: (string | null)[], apres: (string | null)[]) {
  const gardees = new Set(apres.filter(Boolean));
  for (const chemin of avant) {
    if (chemin && !gardees.has(chemin)) await photoPersoService.supprimer(chemin);
  }
}

export type OperationAvecLiens = {
  operation: OperationDetail;
  // Pour une vente : les achats liés ; pour un achat : les ventes liées.
  liens: { operation: OperationDetail; quantite: number }[];
  // Liens d'affichage des photos prises par l'utilisateur (temporaires) : avant, et dos d'une carte.
  photoPerso: string | null;
  photoPersoDos: string | null;
};

export const operationService = {
  // idSerie : limite aux opérations d'une extension (page d'une série).
  // Période de l'historique : semaine / mois / année proposés (de la première opération du flux à aujourd'hui),
  // celle retenue et ses bornes (null pour « tout »).
  async periodeListe(filtres: ListeFiltres) {
    const premiere = await operationRepository.premiereDate(filtres.flux === "tout" ? undefined : filtres.flux);
    throwIfDbError(premiere.error);
    const premiereDate = premiere.data?.date_operation ?? null;
    const aujourdhui = aujourdhuiParis();
    const choisie = periodeChoisie(filtres, premiereDate, aujourdhui);
    return {
      choisie,
      selects: selectsPeriode(filtres.periode, choisie, premiereDate, aujourdhui),
      bornes: filtres.periode === "tout" ? null : bornesPeriode(filtres.periode, choisie, aujourdhui, premiereDate),
    };
  },

  async liste(filtres: ListeFiltres, idSerie?: string, bornes?: { debut: string; fin: string } | null) {
    const { data, error, count } = await operationRepository.list({
      flux: filtres.flux === "tout" ? undefined : filtres.flux,
      idSerie,
      type: filtres.type === "tout" ? undefined : filtres.type,
      recherche: filtres.q,
      debut: bornes?.debut,
      fin: bornes?.fin,
      offset: (filtres.page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    });
    throwIfDbError(error);
    const total = count ?? 0;
    return { items: data ?? [], total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  },

  // Tout le stock de l'utilisateur (les filtres s'appliquent ensuite dans le navigateur).
  async stock(): Promise<LotStock[]> {
    const { data, error } = await operationRepository.listStock({});
    throwIfDbError(error);
    const photos = await photoPersoService.liens((data ?? []).flatMap((o) => [o.photo_perso, o.photo_perso_dos]));
    return (data ?? []).map((o) => ({
      id_operation: o.id_operation,
      flux: o.flux,
      id_produit: o.id_produit,
      produit_nom: o.produit_nom,
      nom_libre: o.nom_libre,
      type_libelle: o.type_libelle,
      sous_type_libelle: o.sous_type_libelle,
      id_gradation: o.id_gradation,
      gradation_libelle: o.gradation_libelle,
      note_gradation: o.note_gradation === null ? null : Number(o.note_gradation),
      label_gradation: o.label_gradation,
      id_serie: o.id_serie,
      serie_libelle: o.serie_libelle,
      // Photo de l'utilisateur en priorité, sinon celle choisie dans le catalogue ou celle du produit.
      image_url: (o.photo_perso && photos.get(o.photo_perso)) || o.image_affichee,
      image_dos: (o.photo_perso_dos && photos.get(o.photo_perso_dos)) || null,
      image_catalogue: o.image_url,
      source_libelle: o.source_libelle,
      date_operation: o.date_operation,
      quantite_restante: o.quantite_restante ?? 0,
      quantite_vendue: o.quantite_vendue ?? 0,
      afficher: o.afficher_collection,
      quantite_ouverte: o.quantite_ouverte,
      ouvrable: peutOuvrir(o),
      prix_unitaire: Number(o.prix_unitaire),
    }));
  },

  // Ouvre des articles d'un achat (quantite < 0 : les remet en stock). La base vérifie le stock restant
  // et que l'achat est bien un scellé / booster de la Collection.
  async ouvrir({ id_operation, quantite }: OuvertureInput): Promise<number> {
    const { data, error } = await operationRepository.ouvrir(id_operation, quantite);
    throwIfDbError(error);
    return data ?? 0;
  },

  async detail(id: string): Promise<OperationAvecLiens | null> {
    const { data: operation, error } = await operationRepository.getById(id);
    throwIfDbError(error);
    if (!operation) return null;
    const photos = await photoPersoService.liens([operation.photo_perso, operation.photo_perso_dos]);
    const photoPerso = (operation.photo_perso && photos.get(operation.photo_perso)) || null;
    const photoPersoDos = (operation.photo_perso_dos && photos.get(operation.photo_perso_dos)) || null;

    const liensRes =
      operation.type_operation === "vente"
        ? await operationRepository.getLiensDeVente(id)
        : await operationRepository.getLiensDAchat(id);
    throwIfDbError(liensRes.error);
    const liens = (liensRes.data ?? []).map((l) => ({
      id: "id_operation_achat" in l ? l.id_operation_achat : l.id_operation_vente,
      quantite: l.quantite,
    }));
    if (liens.length === 0) return { operation, liens: [], photoPerso, photoPersoDos };

    const { data: autres, error: autresError } = await operationRepository.getByIds(liens.map((l) => l.id));
    throwIfDbError(autresError);
    const parId = new Map((autres ?? []).map((o) => [o.id_operation, o]));
    return {
      operation,
      photoPerso,
      photoPersoDos,
      liens: liens
        .flatMap((l) => {
          const o = parId.get(l.id);
          return o ? [{ operation: o, quantite: l.quantite }] : [];
        })
        .sort((a, b) => a.operation.date_operation.localeCompare(b.operation.date_operation)),
    };
  },

  // Liens actuels d'une vente (pour pré-remplir le formulaire de modification).
  async liensDeVente(idVente: string) {
    const { data, error } = await operationRepository.getLiensDeVente(idVente);
    throwIfDbError(error);
    return data ?? [];
  },

  async achatsDisponibles(input: AchatsDisponiblesInput): Promise<AchatDisponible[]> {
    const produit = await catalogueService.getProduitPourOperation(input.id_produit);
    const nomLibre = input.nom_libre.trim().toLowerCase();
    if (produit.nom_libre_requis && !nomLibre) return [];
    // Une carte gradée ne se vend qu'à partir d'achats de la même gradation (loose avec loose).
    const gradation = produit.nom_libre_requis ? input.id_gradation : "";
    const note = gradation ? input.note_gradation : null;
    const label = gradation ? input.label_gradation : null;
    // Même série obligatoire (sans choix : celle du produit).
    const serie = input.id_serie || produit.id_serie || "";

    const dejaLies = input.id_vente ? await this.liensDeVente(input.id_vente) : [];
    const lieParAchat = new Map(dejaLies.map((l) => [l.id_operation_achat, l.quantite]));

    const { data, error } = await operationRepository.getAchatsCompatibles({
      flux: input.flux,
      idProduit: input.id_produit,
      dateMax: input.date_operation,
      idsDejaLies: [...lieParAchat.keys()],
    });
    throwIfDbError(error);

    return (data ?? [])
      .filter((a) => !produit.nom_libre_requis || (a.nom_libre ?? "").toLowerCase() === nomLibre)
      .filter(
        (a) =>
          (a.id_gradation ?? "") === gradation &&
          (a.note_gradation === null ? null : Number(a.note_gradation)) === note &&
          a.label_gradation === label &&
          (a.id_serie ?? "") === serie
      )
      .map((a) => ({
        id_operation: a.id_operation,
        date_operation: a.date_operation,
        created_at: a.created_at,
        quantite: a.quantite,
        prix_unitaire: Number(a.prix_unitaire),
        source_libelle: a.source_libelle,
        // Les articles déjà liés à la vente modifiée redeviennent disponibles pour elle.
        disponible: (a.quantite_restante ?? 0) + (lieParAchat.get(a.id_operation) ?? 0),
      }))
      .filter((a) => a.disponible > 0);
  },

  async creer(values: OperationValues): Promise<string> {
    const v = await normaliser(values);
    // Photo du dos envoyée mais plus utile (ex. l'article n'est plus une carte).
    await supprimerPhotosInutiles([values.photo_perso_dos], [v.photo_perso_dos]);
    if (v.type_operation === "achat") {
      const { data, error } = await operationRepository.insertAchat({ type_operation: "achat", ...achatData(v) });
      throwIfDbError(error);
      return data!.id_operation;
    }
    const { data, error } = await operationRepository.enregistrerVente(venteArgs(v));
    throwIfDbError(error);
    return data!;
  },

  async modifier(id: string, values: OperationValues): Promise<string> {
    const { data: actuelle, error } = await operationRepository.getById(id);
    throwIfDbError(error);
    if (!actuelle) throw new BusinessError("Opération introuvable");
    if (actuelle.type_operation !== values.type_operation) {
      throw new BusinessError("Le type d'une opération (achat / vente) ne peut pas être modifié");
    }

    const v = await normaliser(values);
    if (v.type_operation === "achat") {
      const res = await operationRepository.updateAchat(id, achatData(v));
      throwIfDbError(res.error);
    } else {
      const res = await operationRepository.modifierVente(id, venteArgs(v));
      throwIfDbError(res.error);
    }
    // Photos remplacées ou retirées : les anciennes ne sont plus utilisées.
    await supprimerPhotosInutiles(
      [actuelle.photo_perso, actuelle.photo_perso_dos, values.photo_perso_dos],
      [v.photo_perso, v.photo_perso_dos]
    );
    return id;
  },

  async supprimer(id: string): Promise<void> {
    const { data: operation, error } = await operationRepository.getById(id);
    throwIfDbError(error);
    if (!operation) throw new BusinessError("Opération introuvable");
    if (operation.type_operation === "achat" && (operation.quantite_vendue ?? 0) > 0) {
      throw new BusinessError(messages[DB_ERROR.FOREIGN_KEY_VIOLATION]);
    }
    const res = await operationRepository.delete(id);
    throwIfDbError(res.error, messages);
    await supprimerPhotosInutiles([operation.photo_perso, operation.photo_perso_dos], []);
  },
};
