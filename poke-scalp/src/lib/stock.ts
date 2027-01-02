// Règles d'affichage du stock (fonctions pures, utilisables côté serveur et navigateur).
import type { CalculBooster } from "./prix-booster";
import { arrondi } from "./fifo";
import { type LabelGradation, libelleGradation } from "./gradation";
import type { Cote } from "./cote";
import type { Langue } from "./langue";
import type { Enums } from "@/types/database.types";

type Flux = Enums<"flux_operation">;
export type FluxFiltre = "tout" | Flux;

// Un lot = un achat dont il reste des articles (ou dont des articles ont été ouverts).
export type LotStock = {
  id_operation: string;
  flux: Flux;
  id_produit: string;
  produit_nom: string;
  nom_libre: string | null;
  type_libelle: string;
  sous_type_libelle: string | null;
  // Cartes gradées : société de gradation (null = loose).
  id_gradation: string | null;
  gradation_libelle: string | null;
  note_gradation: number | null;
  label_gradation: LabelGradation | null;
  id_serie: string | null;
  serie_libelle: string | null;
  langue: Langue;
  // Photo affichée (celle de l'achat, sinon celle du produit).
  image_url: string | null;
  // Carte : photo du dos prise par l'utilisateur (lien temporaire).
  image_dos: string | null;
  // Photo choisie dans le catalogue de l'extension (sert à reconnaître la carte dans l'onglet Set).
  image_catalogue: string | null;
  source_libelle: string;
  date_operation: string;
  quantite_restante: number;
  // false : carte gardée seulement pour le Set (classeur), absente du stock.
  afficher: boolean;
  // Articles déjà vendus : un achat lié à des ventes ne peut pas être supprimé.
  quantite_vendue: number;
  // Articles ouverts : sortis du stock, mais toujours comptés dans les achats.
  quantite_ouverte: number;
  // Scellé / booster de la Collection : peut être ouvert.
  ouvrable: boolean;
  prix_unitaire: number;
  // Prix calculé d'une carte de booster : indicatif, jamais compté dans la valeur du stock (null : pas de calcul).
  booster: CalculBooster | null;
  // Carte « Ouverte d'un booster », et l'article ouvert choisi pour elle.
  tiree: boolean;
  id_ouverture: string | null;
  // Prix du marché (null : pas encore de prix, ou article sans prix automatique).
  cote: Cote | null;
  // Prix auquel l'utilisateur veut vendre l'article, à l'unité.
  prix_vise: number | null;
};

// Seuls les scellés et boosters (pas les cartes) achetés pour la Collection peuvent être ouverts :
// ils sortent alors du stock mais restent dans les statistiques d'achat (règle aussi vérifiée par la base).
export function peutOuvrir(achat: { flux: Flux; nom_libre_requis: boolean }): boolean {
  return achat.flux === "collection" && !achat.nom_libre_requis;
}

export type FiltresStock = {
  flux: FluxFiltre;
  // Types d'article choisis (vide : tous).
  types: string[];
  recherche: string;
};

function normaliser(texte: string): string {
  return texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

// Carte gradée : trouvée par « gradée » (même si son nom ne le dit pas), et par sa société, sa note ou son label.
function motsGradation(lot: LotStock): string[] {
  const gradation = libelleGradation(lot);
  return gradation ? [`Carte gradée ${gradation}`, "Cartes gradées"] : [];
}

export function filtrerLots(lots: LotStock[], { flux, types, recherche }: FiltresStock): LotStock[] {
  const q = normaliser(recherche);
  return lots.filter(
    (lot) =>
      (flux === "tout" || lot.flux === flux) &&
      (types.length === 0 || types.includes(lot.type_libelle)) &&
      (!q ||
        [
          lot.produit_nom,
          lot.nom_libre,
          lot.serie_libelle,
          lot.type_libelle,
          lot.sous_type_libelle,
          ...motsGradation(lot),
          lot.source_libelle,
        ].some(
          (champ) => champ && normaliser(champ).includes(q)
        ))
  );
}

export type LigneStock = {
  cle: string;
  nom: string;
  produit_nom: string;
  id_produit: string;
  nom_libre: string | null;
  type_libelle: string;
  sous_type_libelle: string | null;
  id_gradation: string | null;
  gradation_libelle: string | null;
  note_gradation: number | null;
  label_gradation: LabelGradation | null;
  id_serie: string | null;
  serie_libelle: string | null;
  langue: Langue;
  // Photo du premier achat qui en a une (et le dos de la carte pris par l'utilisateur pour ce même achat).
  image_url: string | null;
  image_dos: string | null;
  flux: Flux;
  quantite: number;
  valeur: number;
  // Prix affiché sur la carte : comme valeur, avec le prix calculé des cartes de booster.
  cout: number;
  lots: LotStock[];
};

export const coutUnitaire = (lot: Pick<LotStock, "booster" | "prix_unitaire">): number => lot.booster?.prix ?? lot.prix_unitaire;

// Que des cartes tirées d'un booster : rien n'a été payé pour elles. Avec un achat payé dans la ligne, le prix reste normal.
export const toutTire = (ligne: LigneStock): boolean => ligne.lots.every((lot) => lot.booster !== null);

// Regroupe les lots par produit (et carte, avec sa gradation), par série, par langue et par flux. Les articles ouverts
// et les cartes gardées seulement pour le Set sont exclus.
// Valeur = Σ quantité restante × prix d'achat réel du lot (jamais de prix moyen).
export function grouperStock(lots: LotStock[]): { lignes: LigneStock[]; quantite: number; valeur: number } {
  const lignes = new Map<string, LigneStock>();
  for (const lot of lots) {
    if (lot.quantite_restante <= 0 || !lot.afficher) continue;
    const cle = `${lot.flux}|${lot.id_produit}|${(lot.nom_libre ?? "").toLowerCase()}|${lot.id_gradation ?? ""}|${lot.note_gradation ?? ""}|${lot.label_gradation ?? ""}|${lot.id_serie ?? ""}|${lot.langue}`;
    let ligne = lignes.get(cle);
    if (!ligne) {
      ligne = {
        cle,
        nom: lot.nom_libre ?? lot.produit_nom,
        produit_nom: lot.produit_nom,
        id_produit: lot.id_produit,
        nom_libre: lot.nom_libre,
        type_libelle: lot.type_libelle,
        sous_type_libelle: lot.sous_type_libelle,
        id_gradation: lot.id_gradation,
        gradation_libelle: lot.gradation_libelle,
        note_gradation: lot.note_gradation,
        label_gradation: lot.label_gradation,
        id_serie: lot.id_serie,
        serie_libelle: lot.serie_libelle,
        langue: lot.langue,
        image_url: null,
        image_dos: null,
        flux: lot.flux,
        quantite: 0,
        valeur: 0,
        cout: 0,
        lots: [],
      };
      lignes.set(cle, ligne);
    }
    ligne.quantite += lot.quantite_restante;
    ligne.valeur = arrondi(ligne.valeur + lot.quantite_restante * lot.prix_unitaire);
    ligne.cout = arrondi(ligne.cout + lot.quantite_restante * coutUnitaire(lot));
    ligne.lots.push(lot);
    if (ligne.image_url === null && lot.image_url !== null) {
      ligne.image_url = lot.image_url;
      ligne.image_dos = lot.image_dos;
    }
  }
  const liste = [...lignes.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  return {
    lignes: liste,
    quantite: liste.reduce((s, l) => s + l.quantite, 0),
    valeur: arrondi(liste.reduce((s, l) => s + l.valeur, 0)),
  };
}

// Ordre des tuiles du stock. Date = date d'achat des lots (une ligne à plusieurs lots se classe par son achat
// le plus récent, ou le plus ancien pour « Plus ancien ») ; prix = valeur affichée sur la tuile.
export const TRIS_STOCK = [
  { value: "recent", label: "Plus récent en haut" },
  { value: "ancien", label: "Plus ancien en haut" },
  { value: "cher", label: "Plus cher en haut" },
  { value: "moins-cher", label: "Moins cher en haut" },
] as const;
export type TriStock = (typeof TRIS_STOCK)[number]["value"];
export const TRI_STOCK_DEFAUT: TriStock = "recent";

export function estTriStock(valeur: unknown): valeur is TriStock {
  return TRIS_STOCK.some((t) => t.value === valeur);
}

// Date d'achat affichée sur la tuile : celle de l'achat le plus récent encore en stock.
export function dernierAchat(ligne: LigneStock): string {
  return ligne.lots.reduce((max, lot) => (lot.date_operation > max ? lot.date_operation : max), "");
}

export function trierLignes(lignes: LigneStock[], tri: TriStock): LigneStock[] {
  const dates = (l: LigneStock) => l.lots.map((lot) => lot.date_operation).sort();
  const plusAncienne = (l: LigneStock) => dates(l)[0] ?? "";
  const comparer: (a: LigneStock, b: LigneStock) => number = {
    recent: (a: LigneStock, b: LigneStock) => dernierAchat(b).localeCompare(dernierAchat(a)),
    ancien: (a: LigneStock, b: LigneStock) => plusAncienne(a).localeCompare(plusAncienne(b)),
    cher: (a: LigneStock, b: LigneStock) => b.cout - a.cout,
    "moins-cher": (a: LigneStock, b: LigneStock) => a.cout - b.cout,
  }[tri];
  return [...lignes].sort((a, b) => comparer(a, b) || a.nom.localeCompare(b.nom, "fr"));
}

// Articles ouverts (hors stock) : les achats concernés et l'argent qu'on y a mis.
export function recapOuverts(lots: LotStock[]): { lots: LotStock[]; quantite: number; valeur: number } {
  const ouverts = lots
    .filter((lot) => lot.quantite_ouverte > 0)
    .sort(
      (a, b) =>
        (a.nom_libre ?? a.produit_nom).localeCompare(b.nom_libre ?? b.produit_nom, "fr") ||
        a.date_operation.localeCompare(b.date_operation)
    );
  return {
    lots: ouverts,
    quantite: ouverts.reduce((s, l) => s + l.quantite_ouverte, 0),
    valeur: arrondi(ouverts.reduce((s, l) => s + l.quantite_ouverte * l.prix_unitaire, 0)),
  };
}

// Cartes gardées seulement pour le Set : en stock, mais pas affichées dans la collection. Rendues affichables, pour leur
// propre liste.
export const lotsNonAffiches = (lots: LotStock[]): LotStock[] =>
  lots.filter((lot) => lot.quantite_restante > 0 && !lot.afficher).map((lot) => ({ ...lot, afficher: true }));

// Types d'article présents, dans l'ordre alphabétique.
export function typesPresents(lots: LotStock[]): string[] {
  return [...new Set(lots.map((l) => l.type_libelle))].sort((a, b) => a.localeCompare(b, "fr"));
}

// Page d'une extension : les cartes (lignes avec un nom de carte) sont regroupées sur une seule tuile.
export function separerCartes(lignes: LigneStock[]): {
  cartes: LigneStock[];
  autres: LigneStock[];
  quantite: number;
  valeur: number;
  // Jusqu'à 3 photos de cartes pour illustrer la tuile.
  photos: string[];
} {
  const cartes = lignes.filter((l) => l.nom_libre !== null);
  return {
    cartes,
    autres: lignes.filter((l) => l.nom_libre === null),
    quantite: cartes.reduce((s, l) => s + l.quantite, 0),
    valeur: arrondi(cartes.reduce((s, l) => s + l.valeur, 0)),
    photos: cartes.flatMap((l) => (l.image_url ? [l.image_url] : [])).slice(0, 3),
  };
}
