import { arrondi, beneficeVente } from "./fifo";
import { libelleGradation } from "./gradation";
import { TYPE_RANDOM } from "./labels";
import { LANGUE_LABEL } from "./langue";
import type { Views } from "@/types/database.types";

type Detail = Views<"operation_detail">;

// Nom affiché d'une opération : nom de la carte si présent, sinon nom du produit.
export function nomOperation(o: Pick<Detail, "produit_nom" | "nom_libre">): string {
  return o.nom_libre ?? o.produit_nom;
}

// Ligne d'infos sous le nom : série · type · précision (ex. "ME05 · Scellé · ETB"),
// la langue si ce n'est pas le français,
// et pour une carte gradée la société, la note et le label (ex. "Carte · Gradée PSA 10").
export function sousTitre(
  o: Pick<
    Detail,
    "serie_libelle" | "type_libelle" | "sous_type_libelle" | "gradation_libelle" | "note_gradation" | "label_gradation" | "langue"
  >
): string {
  // Objet Random : le badge du flux le dit déjà.
  if (o.type_libelle === TYPE_RANDOM) return "";
  const gradation = libelleGradation(o);
  return [
    o.serie_libelle,
    o.type_libelle,
    o.sous_type_libelle,
    gradation && `Gradée ${gradation}`,
    o.langue !== "fr" && LANGUE_LABEL[o.langue],
  ]
    .filter(Boolean)
    .join(" · ");
}

// Bénéfice d'une vente (null pour un achat) : les articles sans achat associé comptent comme bénéfice pur.
export function beneficeOperation(o: Detail): number | null {
  if (o.type_operation !== "vente") return null;
  return beneficeVente(Number(o.prix_unitaire), o.quantite, Number(o.cout_lie ?? 0));
}

// Valeurs de départ du formulaire de modification, à partir d'une opération enregistrée.
export function valeursDepuisOperation(o: Detail, liens: { id_operation_achat: string; quantite: number }[]) {
  return {
    type_operation: o.type_operation,
    flux: o.flux,
    id_produit: o.id_produit,
    nom_libre: o.nom_libre ?? "",
    gradee: o.id_gradation !== null,
    id_gradation: o.id_gradation ?? "",
    note_gradation: o.note_gradation === null ? null : Number(o.note_gradation),
    label_gradation: o.label_gradation,
    langue: o.langue,
    id_serie: o.id_serie ?? "",
    image_url: o.image_url,
    photo_perso: o.photo_perso,
    photo_perso_dos: o.photo_perso_dos,
    afficher_collection: o.afficher_collection ?? true,
    quantite: o.quantite,
    // Le prix enregistré comprend la gradation : le formulaire les montre séparément.
    prix_unitaire: arrondi(Number(o.prix_unitaire) - Number(o.prix_gradation ?? 0)),
    prix_gradation: Number(o.prix_gradation ?? 0),
    date_operation: o.date_operation,
    id_source: o.id_source,
    liens,
  };
}
