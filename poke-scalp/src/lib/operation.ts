import { beneficeVente } from "./fifo";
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
