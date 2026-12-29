import "server-only";
import { after } from "next/server";
import { coteService } from "./cote.service";
import { operationRepository } from "../repositories/operation.repository";
import { catalogueService } from "./catalogue.service";
import { photoPersoService } from "./photo-perso.service";
import { photoService } from "./photo.service";
import { BusinessError, DB_ERROR, throwIfDbError } from "../error";
import { type AchatDisponible, arrondi } from "@/lib/fifo";
import { type InfosManquantes, aReconnaitre, nonReconnue, sansSerie } from "@/lib/info-manquante";
import { SOURCE_BOOSTER, TYPE_RANDOM } from "@/lib/labels";
import { bornesPeriode, periodeChoisie, selectsPeriode } from "@/lib/periode";
import { aujourdhuiParis } from "@/lib/stats";
import { stockParSerie } from "@/lib/blocs";
import { nomDeCarte } from "@/lib/photo";
import { etatDuSet } from "@/lib/set";
import { type LotStock, peutOuvrir } from "@/lib/stock";
import { type Ouverture, calculBooster, estTiree } from "@/lib/prix-booster";
import type { AchatsDisponiblesInput, ListeFiltres, LienOuvertureInput, OperationValues, OuvertureInput, SetCompletInput, VentesInput } from "@/schemas/operation.schema";
import type { Views } from "@/types/database.types";

export type OperationDetail = Views<"operation_detail">;

export const PAGE_SIZE = 20;

const messages = {
  [DB_ERROR.FOREIGN_KEY_VIOLATION]:
    "Cet achat est lié à des ventes : supprime d'abord ces ventes (ou retire leurs liens) avant de le supprimer.",
};

// Le nom libre et la gradation ne sont gardés que pour les produits qui les exigent (cartes). Un objet Random n'a qu'un
// nom : ni gradation, ni série, ni photo du catalogue. La base vérifie que l'option Random est activée.
async function normaliser(values: OperationValues) {
  const produit = await catalogueService.getProduitPourOperation(values.id_produit);
  const random = values.flux === "random";
  const carte = produit.nom_libre_requis && !random;
  const nomLibre = values.nom_libre.trim();
  if (carte && !nomLibre) {
    throw new BusinessError("Indique le nom de la carte", "nom_libre");
  }
  if (random && !nomLibre) {
    throw new BusinessError("Indique le nom de l'objet", "nom_libre");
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
    achatCarte,
    // Photo du dos : achat d'une carte uniquement.
    photo_perso_dos: achatCarte ? values.photo_perso_dos : null,
    // Masquer du stock : seulement une carte achetée en Collection.
    afficher_collection: achatCarte && values.flux === "collection" ? values.afficher_collection : true,
    nom_libre: carte || random ? nomLibre : null,
    image_url: random ? null : values.image_url,
    // null = carte loose (ou produit qui n'est pas une carte).
    id_gradation: gradee ? values.id_gradation : null,
    note_gradation: gradee ? values.note_gradation : null,
    // La base vérifie que la société propose bien ce label.
    label_gradation: gradee ? values.label_gradation : null,
    // La base vérifie que l'extension est bien de cette langue.
    langue: random ? "fr" : values.langue,
    // Sans série choisie : celle du produit (la base fait de même).
    id_serie: random ? null : values.id_serie || produit.id_serie,
  };
}

type ValeursNormalisees = Awaited<ReturnType<typeof normaliser>>;

function venteArgs(v: ValeursNormalisees) {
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
    p_langue: v.langue,
  };
}

function achatData(v: ValeursNormalisees) {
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
    langue: v.langue,
    image_url: v.image_url,
    photo_perso: v.photo_perso,
    prix_gradation: v.prix_gradation,
    photo_perso_dos: v.photo_perso_dos,
    afficher_collection: v.afficher_collection,
  };
}

// Photos de l'utilisateur pas gardées (remplacées, retirées ou plus utilisées) : supprimées
// une fois la réponse envoyée, pour ne pas faire attendre l'utilisateur.
function supprimerPhotosInutiles(avant: (string | null)[], apres: (string | null)[]) {
  const inutiles = [...new Set(avant)].filter((c): c is string => !!c && !apres.includes(c));
  if (inutiles.length > 0) after(() => photoPersoService.supprimer(inutiles));
}

// Photos prises par l'utilisateur et jointes à l'opération (null = pas de nouvelle photo).
export type NouvellesPhotos = { avant: File | null; dos: File | null };

// Dépose les nouvelles photos, puis enregistre l'opération avec leurs chemins. Si quelque chose échoue (dépôt d'une
// des photos, refus de la base), les photos déjà déposées sont supprimées : aucune ne reste sans opération.
async function avecPhotos<T>(
  idUser: string,
  v: ValeursNormalisees,
  { avant, dos }: NouvellesPhotos,
  enregistrer: (v: ValeursNormalisees) => Promise<T>
): Promise<T> {
  const depots = await Promise.allSettled(
    // Dos : achat d'une carte uniquement.
    [avant, v.achatCarte ? dos : null].map((photo) => (photo ? photoPersoService.deposer(idUser, photo) : null))
  );
  const [cheminAvant, cheminDos] = depots.map((d) => (d.status === "fulfilled" ? d.value : null));
  try {
    const echec = depots.find((d) => d.status === "rejected");
    if (echec) throw echec.reason;
    return await enregistrer({
      ...v,
      photo_perso: cheminAvant ?? v.photo_perso,
      photo_perso_dos: cheminDos ?? v.photo_perso_dos,
    });
  } catch (e) {
    supprimerPhotosInutiles([cheminAvant, cheminDos], []);
    throw e;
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

  // Page de l'historique. « Tout » n'a pas de bornes : la période et la liste sont lues en même temps.
  async historique(filtres: ListeFiltres) {
    if (filtres.periode === "tout") {
      const [periode, liste] = await Promise.all([this.periodeListe(filtres), this.liste(filtres)]);
      return { periode, ...liste };
    }
    const periode = await this.periodeListe(filtres);
    return { periode, ...(await this.liste(filtres, { bornes: periode.bornes })) };
  },

  async liste(
    filtres: Pick<ListeFiltres, "flux" | "type" | "q" | "page">,
    { idSerie, bornes }: { idSerie?: string; bornes?: { debut: string; fin: string } | null } = {}
  ) {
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

  // L'historique contient-il au moins une opération Random ?
  async aDuRandom(): Promise<boolean> {
    const { data, error } = await operationRepository.uneOperationRandom();
    throwIfDbError(error);
    return data !== null;
  },

  // Tout le stock de l'utilisateur (les filtres s'appliquent ensuite dans le navigateur).
  // idSerie : seulement celui d'une extension.
  async stock(idSerie?: string): Promise<LotStock[]> {
    const [{ data, error }, cotes, vises] = await Promise.all([
      operationRepository.listStock(idSerie),
      coteService.mesCotes(),
      coteService.prixVises(),
    ]);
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
      langue: o.langue,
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
      booster: calculBooster(o),
      tiree: estTiree(o),
      id_ouverture: o.id_ouverture,
      cote: cotes.get(o.id_operation) ?? null,
      prix_vise: vises.get(o.id_operation) ?? null,
    }));
  },

  // Articles auxquels il manque une info pour que leur prix soit cherché. Une seule lecture du catalogue par série et langue.
  async infosManquantes(lots: LotStock[]): Promise<InfosManquantes> {
    const infos: InfosManquantes = {};
    for (const lot of lots) if (sansSerie(lot)) infos[lot.id_operation] = "serie";
    const groupes = Map.groupBy(lots.filter(aReconnaitre), (l) => `${l.id_serie}|${l.langue}`);
    await Promise.all(
      [...groupes.values()].map(async (groupe) => {
        // Catalogue indisponible : rien n'est signalé.
        const cartes = await photoService.catalogue(groupe[0].id_serie!, "carte", groupe[0].langue).catch(() => []);
        for (const lot of groupe) if (nonReconnue(lot, cartes)) infos[lot.id_operation] = "carte";
      })
    );
    return infos;
  },

  // Nombre d'articles en stock par extension (id_serie -> quantité).
  async stockParSerie(): Promise<Record<string, number>> {
    const { data, error } = await operationRepository.listQuantitesParSerie();
    throwIfDbError(error);
    return Object.fromEntries(
      stockParSerie((data ?? []).map((l) => ({ id_serie: l.id_serie, quantite_restante: l.quantite_restante ?? 0 })))
    );
  },

  // Ouvre des articles d'un achat (quantite < 0 : les remet en stock). La base vérifie le stock restant
  // et que l'achat est bien un scellé / booster de la Collection.
  async ouvrir({ id_operation, quantite }: OuvertureInput): Promise<number> {
    const { data, error } = await operationRepository.ouvrir(id_operation, quantite);
    throwIfDbError(error);
    return data ?? 0;
  },

  async ouvertures(): Promise<Ouverture[]> {
    const { data, error } = await operationRepository.listOuvertures();
    throwIfDbError(error);
    return (data ?? []).map((o) => ({
      id_operation: o.id_operation,
      nom: o.nom_libre ?? o.produit_nom,
      id_serie: o.id_serie,
      date_operation: o.date_operation,
    }));
  },

  async lierOuverture({ ids, id_ouverture }: LienOuvertureInput): Promise<void> {
    const { error } = await operationRepository.lierOuverture(ids, id_ouverture);
    throwIfDbError(error);
  },

  async detail(id: string): Promise<OperationAvecLiens | null> {
    // Achat ou vente, on ne le sait pas encore : on lit les deux sens des liens en même temps que l'opération
    // (l'un des deux est toujours vide).
    const [{ data: operation, error }, deVente, dAchat] = await Promise.all([
      operationRepository.getById(id),
      operationRepository.getLiensDeVente(id),
      operationRepository.getLiensDAchat(id),
    ]);
    throwIfDbError(error);
    throwIfDbError(deVente.error);
    throwIfDbError(dAchat.error);
    if (!operation) return null;
    const liens = [
      ...(deVente.data ?? []).map((l) => ({ id: l.id_operation_achat, quantite: l.quantite })),
      ...(dAchat.data ?? []).map((l) => ({ id: l.id_operation_vente, quantite: l.quantite })),
    ];

    const [photos, { data: autres, error: autresError }] = await Promise.all([
      photoPersoService.liens([operation.photo_perso, operation.photo_perso_dos]),
      liens.length > 0 ? operationRepository.getByIds(liens.map((l) => l.id)) : { data: [], error: null },
    ]);
    throwIfDbError(autresError);
    const photoPerso = (operation.photo_perso && photos.get(operation.photo_perso)) || null;
    const photoPersoDos = (operation.photo_perso_dos && photos.get(operation.photo_perso_dos)) || null;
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

  // Plusieurs ventes d'un coup, en une seule transaction. Renvoie leur nombre.
  async vendre({ id_source, date_operation, ventes }: VentesInput): Promise<number> {
    const { data, error } = await operationRepository.enregistrerVentes(id_source, date_operation, ventes);
    throwIfDbError(error);
    return data ?? 0;
  },

  async achatsDisponibles(input: AchatsDisponiblesInput): Promise<AchatDisponible[]> {
    const [produit, dejaLies] = await Promise.all([
      catalogueService.getProduitPourOperation(input.id_produit),
      input.id_vente ? this.liensDeVente(input.id_vente) : [],
    ]);
    const nomLibre = input.nom_libre.trim().toLowerCase();
    if (produit.nom_libre_requis && !nomLibre) return [];
    // Une carte gradée ne se vend qu'à partir d'achats de la même gradation (loose avec loose).
    const gradation = produit.nom_libre_requis ? input.id_gradation : "";
    const note = gradation ? input.note_gradation : null;
    const label = gradation ? input.label_gradation : null;
    // Même série obligatoire (sans choix : celle du produit).
    const serie = input.id_serie || produit.id_serie || "";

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
          (a.id_serie ?? "") === serie &&
          a.langue === input.langue
      )
      .map((a) => ({
        id_operation: a.id_operation,
        date_operation: a.date_operation,
        created_at: a.created_at,
        quantite: a.quantite,
        prix_unitaire: Number(a.prix_unitaire),
        part_booster: a.prix_booster === null ? null : arrondi(Number(a.prix_booster) - Number(a.prix_unitaire)),
        source_libelle: a.source_libelle,
        // Les articles déjà liés à la vente modifiée redeviennent disponibles pour elle.
        disponible: (a.quantite_restante ?? 0) + (lieParAchat.get(a.id_operation) ?? 0),
      }))
      .filter((a) => a.disponible > 0);
  },

  async creer(idUser: string, values: OperationValues, photos: NouvellesPhotos): Promise<string> {
    return avecPhotos(idUser, await normaliser(values), photos, async (v) => {
      if (v.type_operation === "achat") {
        const { data, error } = await operationRepository.insertAchat({ type_operation: "achat", ...achatData(v) });
        throwIfDbError(error);
        return data!.id_operation;
      }
      const { data, error } = await operationRepository.enregistrerVente(venteArgs(v));
      throwIfDbError(error);
      return data!;
    });
  },

  // « J'ai tout le set » : ajoute les cartes manquantes d'une extension, à 0 € (tirées de boosters) et gardées seulement
  // pour le Set. Ce qui manque est recalculé ici, et seules les cartes montrées à l'utilisateur sont ajoutées : ni
  // doublon, ni surprise si le catalogue a changé entre-temps.
  async completerSet({ id_serie, cartes: demandees }: SetCompletInput): Promise<number> {
    const [serie, cartes, stock, { types, produits, sources }] = await Promise.all([
      catalogueService.getSerie(id_serie),
      photoService.catalogue(id_serie, "carte"),
      operationRepository.listStock(id_serie),
      catalogueService.getCatalogue(),
    ]);
    throwIfDbError(stock.error);
    const type = types.find((t) => t.nom_libre_requis && t.libelle !== TYPE_RANDOM);
    const produit = produits.find((p) => p.id_type_item === type?.id_type_item);
    const source = sources.find((s) => s.libelle === SOURCE_BOOSTER);
    if (!serie || !produit || !source) throw new BusinessError("Ajout impossible pour cette extension");

    const lots = (stock.data ?? []).map((o) => ({
      nom_libre: o.nom_libre,
      image_catalogue: o.image_url,
      quantite_restante: o.quantite_restante ?? 0,
    }));
    const voulues = new Set(demandees);
    const manquantes = etatDuSet(cartes, lots).cartes.filter((c) => c.quantite === 0 && voulues.has(c.id));
    if (manquantes.length === 0) throw new BusinessError("Aucune carte à ajouter : recharge la page");

    const photos = await Promise.all(manquantes.map(photoService.photoEnLigne));
    const { error } = await operationRepository.insertAchats(
      manquantes.map((carte, i) => ({
        type_operation: "achat",
        flux: "collection",
        id_produit: produit.id_produit,
        id_source: source.id_source,
        id_serie,
        langue: serie.japonaise ? "ja" : "fr",
        nom_libre: nomDeCarte(carte).slice(0, 120),
        image_url: photos[i],
        quantite: 1,
        prix_unitaire: 0,
        date_operation: aujourdhuiParis(),
        afficher_collection: false,
      }))
    );
    throwIfDbError(error);
    return manquantes.length;
  },

  async modifier(idUser: string, id: string, values: OperationValues, photos: NouvellesPhotos): Promise<string> {
    const [{ data: actuelle, error }, normalisees] = await Promise.all([
      operationRepository.getAvantModification(id),
      // L'opération est vérifiée d'abord : une erreur sur les valeurs n'est signalée qu'ensuite.
      normaliser(values).then(
        (v) => ({ v }),
        (erreur: unknown) => ({ erreur })
      ),
    ]);
    throwIfDbError(error);
    if (!actuelle) throw new BusinessError("Opération introuvable");
    if (actuelle.type_operation !== values.type_operation) {
      throw new BusinessError("Le type d'une opération (achat / vente) ne peut pas être modifié");
    }

    if ("erreur" in normalisees) throw normalisees.erreur;
    return avecPhotos(idUser, normalisees.v, photos, async (v) => {
      const { error } =
        v.type_operation === "achat"
          ? await operationRepository.updateAchat(id, achatData(v))
          : await operationRepository.modifierVente(id, venteArgs(v));
      throwIfDbError(error);
      // Photos remplacées ou retirées : les anciennes ne sont plus utilisées.
      supprimerPhotosInutiles([actuelle.photo_perso, actuelle.photo_perso_dos], [v.photo_perso, v.photo_perso_dos]);
      return id;
    });
  },

  async supprimer(id: string): Promise<void> {
    // Un achat lié à des ventes est refusé par la base (clé étrangère) : pas besoin de le relire avant.
    const { data, error } = await operationRepository.delete(id);
    throwIfDbError(error, messages);
    if (!data) throw new BusinessError("Opération introuvable");
    supprimerPhotosInutiles([data.photo_perso, data.photo_perso_dos], []);
  },
};
