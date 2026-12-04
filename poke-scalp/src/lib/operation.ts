import { arrondi, beneficeVente } from "./fifo";
import type { Views } from "@/types/database.types";

type Detail = Views<"operation_detail">;

// Nom affiché d'une opération : nom de la carte si présent, sinon nom du produit.
export function nomOperation(o: Pick<Detail, "produit_nom" | "nom_libre">): string {
  return o.nom_libre ?? o.produit_nom;
}

// Bénéfice d'une vente sur ses articles liés (null pour un achat ou une vente sans lien).
export function beneficeOperation(o: Detail): number | null {
  if (o.type_operation !== "vente" || !o.quantite_liee) return null;
  return beneficeVente(Number(o.prix_unitaire), o.quantite_liee, Number(o.cout_lie ?? 0));
}

export type LigneStock = {
  cle: string;
  nom: string;
  produit_nom: string;
  type_libelle: string;
  serie_libelle: string | null;
  flux: Detail["flux"];
  quantite: number;
  valeur: number;
  lots: { id_operation: string; date_operation: string; quantite_restante: number; prix_unitaire: number; source_libelle: string }[];
};

// Regroupe les achats en stock par produit (et carte), en gardant le détail par lot d'achat.
// La valeur du stock = Σ quantité restante × prix d'achat réel du lot (pas de prix moyen).
export function grouperStock(achats: Detail[]): { lignes: LigneStock[]; quantite: number; valeur: number } {
  const lignes = new Map<string, LigneStock>();
  for (const a of achats) {
    const restant = a.quantite_restante ?? 0;
    if (restant <= 0) continue;
    const cle = `${a.flux}|${a.id_produit}|${(a.nom_libre ?? "").toLowerCase()}`;
    let ligne = lignes.get(cle);
    if (!ligne) {
      ligne = {
        cle,
        nom: nomOperation(a),
        produit_nom: a.produit_nom,
        type_libelle: a.type_libelle,
        serie_libelle: a.serie_libelle,
        flux: a.flux,
        quantite: 0,
        valeur: 0,
        lots: [],
      };
      lignes.set(cle, ligne);
    }
    const prix = Number(a.prix_unitaire);
    ligne.quantite += restant;
    ligne.valeur = arrondi(ligne.valeur + restant * prix);
    ligne.lots.push({
      id_operation: a.id_operation,
      date_operation: a.date_operation,
      quantite_restante: restant,
      prix_unitaire: prix,
      source_libelle: a.source_libelle,
    });
  }
  const liste = [...lignes.values()].sort((x, y) => x.nom.localeCompare(y.nom, "fr"));
  return {
    lignes: liste,
    quantite: liste.reduce((s, l) => s + l.quantite, 0),
    valeur: arrondi(liste.reduce((s, l) => s + l.valeur, 0)),
  };
}

// Valeurs de départ du formulaire de modification, à partir d'une opération enregistrée.
export function valeursDepuisOperation(o: Detail, liens: { id_operation_achat: string; quantite: number }[]) {
  return {
    type_operation: o.type_operation,
    flux: o.flux,
    id_produit: o.id_produit,
    nom_libre: o.nom_libre ?? "",
    quantite: o.quantite,
    prix_unitaire: Number(o.prix_unitaire),
    date_operation: o.date_operation,
    id_source: o.id_source,
    liens,
  };
}
