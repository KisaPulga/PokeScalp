// Articles choisis dans le stock, pour les vendre ou en faire une annonce (fonctions pures).
import { type Lien, arrondi, proposerFifo } from "./fifo";
import { libelleGradation } from "./gradation";
import { TYPE_AUTRE, TYPE_RANDOM } from "./labels";
import { LANGUE_LABEL } from "./langue";
import { numeroCourt } from "./set";
import { type LigneStock, type LotStock, coutUnitaire, grouperStock } from "./stock";

// Tuiles choisies : clé de la ligne -> ses achats, tels qu'affichés au moment du choix.
export type Selection = ReadonlyMap<string, string[]>;

export function basculer(selection: Selection, ligne: LigneStock): Selection {
  const suite = new Map(selection);
  if (!suite.delete(ligne.cle)) suite.set(ligne.cle, ligne.lots.map((l) => l.id_operation));
  return suite;
}

// Les articles choisis, avec le stock à jour (un article vendu entre-temps disparaît).
export function lignesChoisies(lots: LotStock[], selection: Selection): LigneStock[] {
  const ids = new Set([...selection.values()].flat());
  // Une carte gardée seulement dans le Set peut être choisie depuis les prix visés.
  return grouperStock(lots.filter((l) => ids.has(l.id_operation)).map((l) => ({ ...l, afficher: true }))).lignes;
}

// Achats utilisés par une vente : les plus anciens d'abord, jamais datés après la vente. S'il en manque, la liste est incomplète.
export function achatsVendus(ligne: LigneStock, quantite: number, date?: string): { lot: LotStock; quantite: number }[] {
  const lots = ligne.lots
    .filter((l) => !date || l.date_operation <= date)
    .sort((a, b) => a.date_operation.localeCompare(b.date_operation));
  const parId = new Map(lots.map((l) => [l.id_operation, l]));
  return proposerFifo(lots.map((l) => ({ id_operation: l.id_operation, disponible: l.quantite_restante })), quantite).map(
    (lien: Lien) => ({ lot: parId.get(lien.id_operation_achat)!, quantite: lien.quantite })
  );
}

type Vendus = ReturnType<typeof achatsVendus>;

// Coût affiché (avec le prix calculé des cartes de booster), et coût payé : le seul retiré du bénéfice.
export const coutAffiche = (vendus: Vendus): number =>
  arrondi(vendus.reduce((s, v) => s + v.quantite * coutUnitaire(v.lot), 0));
export const coutPaye = (vendus: Vendus): number =>
  arrondi(vendus.reduce((s, v) => s + v.quantite * v.lot.prix_unitaire, 0));

// imprime : numéro écrit sur la carte (121/088) ; catalogue : celui qui est dans le nom de l'article (121).
export type NumeroCarte = { imprime: string; catalogue: string };
export type ArticleAnnonce = { ligne: LigneStock; quantite: number; prix: number; numero?: NumeroCarte | null };

// « Miaouss-ex 121 Gradée » -> « Miaouss-ex Gradée » : le numéro est écrit juste après, en entier.
function nomSansNumero(nom: string, { imprime, catalogue }: NumeroCarte): string {
  const mots = nom.split(/\s+/);
  const i = mots.findLastIndex((m) => [imprime, catalogue].some((n) => numeroCourt(m) === numeroCourt(n)));
  return i > 0 ? mots.toSpliced(i, 1).join(" ") : nom;
}

// 15 -> « 15 € », 12.5 -> « 12,50 € » (espaces simples : le texte est collé dans d'autres applications).
function prixTexte(prix: number): string {
  return `${Number.isInteger(prix) ? prix : prix.toFixed(2).replace(".", ",")} €`;
}

function ligneAnnonce({ ligne, quantite, prix, numero }: ArticleAnnonce): string {
  const gradation = libelleGradation(ligne);
  const sansLangue = ligne.type_libelle === TYPE_RANDOM || ligne.type_libelle === TYPE_AUTRE;
  const nom = numero ? nomSansNumero(ligne.nom, numero) : ligne.nom;
  const infos = [nom, numero?.imprime, !sansLangue && LANGUE_LABEL[ligne.langue], gradation && `Gradée ${gradation}`]
    .filter(Boolean)
    .join(" - ");
  return quantite > 1
    ? `• ${infos} (x${quantite}) : ${prixTexte(arrondi(prix * quantite))} (${prixTexte(prix)} l'unité)`
    : `• ${infos} : ${prixTexte(prix)}`;
}

const total = (articles: ArticleAnnonce[]): number => arrondi(articles.reduce((s, a) => s + a.prix * a.quantite, 0));

// Texte à coller sur Facebook ou ailleurs : par extension, avec les prix souhaités. Jamais les prix d'achat.
export function texteAnnonce(articles: ArticleAnnonce[]): string {
  const groupes = [...Map.groupBy(articles, (a) => a.ligne.serie_libelle ?? "")].sort(
    // Les articles sans extension à la fin.
    ([a], [b]) => Number(a === "") - Number(b === "") || a.localeCompare(b, "fr")
  );
  return [
    "Bonjour, j'aimerais mettre tous ces items en vente.",
    ...groupes.map(([serie, liste]) => [(serie || "Autres articles").toUpperCase(), ...liste.map(ligneAnnonce)].join("\n")),
    `TOTAL : ${prixTexte(total(articles))}`,
    "Contactez-moi en message privé.",
  ].join("\n\n");
}
