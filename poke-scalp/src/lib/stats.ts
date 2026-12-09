// Statistiques du dashboard (fonctions pures, sans accès base).
// Règles : jamais de prix moyen ; le bénéfice d'une vente = son prix moins le coût réel des achats liés
// (un article sans achat associé coûte 0), compté à la date de la vente.

import { arrondi } from "./fifo";

export const PERIODES = ["semaine", "mois", "annee", "tout"] as const;
export type Periode = (typeof PERIODES)[number];
export type Granularite = "jour" | "mois" | "annee";

export type OperationStat = {
  type_operation: "achat" | "vente";
  date_operation: string;
  quantite: number;
  prix_unitaire: number;
  quantite_liee: number | null;
  cout_lie: number | null;
  // Achat : articles vendus, ouverts et encore là (stock ou classeur).
  quantite_vendue?: number | null;
  quantite_ouverte?: number | null;
  quantite_restante?: number | null;
};

// Où est passé l'argent des achats : vendu + ouvert + restant = dépenses (au prix d'achat réel).
export type Repartition = { vendu: number; ouvert: number; restant: number };

export type Intervalle = { debut: string; fin: string; granularite: Granularite };

export type PointStat = { cle: string; label: string; depenses: number; ventes: number; benefice: number };

export type Totaux = {
  depenses: number;
  ventes: number;
  benefice: number;
  coutLie: number;
  ventesSansAchat: number;
  nbAchats: number;
  nbVentes: number;
  // Achats de la période : argent des articles ouverts, et leur nombre.
  ouvert: number;
  nbOuverts: number;
  repartition: Repartition;
  // null quand le dénominateur est nul (pas de ROI calculable)
  roiVentes: number | null;
  roiAchats: number | null;
};

const JOUR = 86_400_000;

function versDate(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`);
}
function versIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
export function ajouterJours(iso: string, n: number): string {
  return versIso(new Date(versDate(iso).getTime() + n * JOUR));
}

// Date du jour en France (le serveur tourne en UTC).
export function aujourdhuiParis(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(now);
}

// Bornes de la période choisie (dates incluses) et pas du graphique.
export function intervalle(periode: Periode, annee: number, aujourdhui: string, premiereDate: string | null): Intervalle {
  switch (periode) {
    case "semaine":
      return { debut: ajouterJours(aujourdhui, -6), fin: aujourdhui, granularite: "jour" };
    case "mois":
      return { debut: ajouterJours(aujourdhui, -29), fin: aujourdhui, granularite: "jour" };
    case "annee":
      return { debut: `${annee}-01-01`, fin: `${annee}-12-31`, granularite: "mois" };
    case "tout": {
      const debut = premiereDate && premiereDate < aujourdhui ? premiereDate : aujourdhui;
      const mois =
        (Number(aujourdhui.slice(0, 4)) - Number(debut.slice(0, 4))) * 12 +
        Number(aujourdhui.slice(5, 7)) -
        Number(debut.slice(5, 7));
      // Au-delà de 3 ans, un point par mois devient illisible : un point par année.
      return { debut, fin: aujourdhui, granularite: mois > 36 ? "annee" : "mois" };
    }
  }
}

const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

function cleDe(iso: string, g: Granularite): string {
  return g === "jour" ? iso.slice(0, 10) : g === "mois" ? iso.slice(0, 7) : iso.slice(0, 4);
}

function labelDe(cle: string, g: Granularite, multiAnnees: boolean): string {
  if (g === "annee") return cle;
  if (g === "mois") {
    const m = MOIS_COURT[Number(cle.slice(5, 7)) - 1];
    return multiAnnees ? `${m} ${cle.slice(2, 4)}` : m;
  }
  return `${cle.slice(8, 10)}/${cle.slice(5, 7)}`;
}

// Toutes les cases de l'intervalle, y compris celles sans opération (valeur 0).
export function cases({ debut, fin, granularite }: Intervalle): { cle: string; label: string }[] {
  const multiAnnees = debut.slice(0, 4) !== fin.slice(0, 4);
  const cles: string[] = [];
  if (granularite === "jour") {
    for (let d = debut; d <= fin; d = ajouterJours(d, 1)) cles.push(d);
  } else if (granularite === "mois") {
    let a = Number(debut.slice(0, 4));
    let m = Number(debut.slice(5, 7));
    const cleFin = fin.slice(0, 7);
    for (;;) {
      const cle = `${a}-${String(m).padStart(2, "0")}`;
      cles.push(cle);
      if (cle >= cleFin) break;
      m += 1;
      if (m > 12) {
        m = 1;
        a += 1;
      }
    }
  } else {
    for (let a = Number(debut.slice(0, 4)); a <= Number(fin.slice(0, 4)); a++) cles.push(String(a));
  }
  return cles.map((cle) => ({ cle, label: labelDe(cle, granularite, multiAnnees) }));
}

function beneficeDe(o: OperationStat): number {
  // Articles sans achat associé : coût 0, leur vente est un bénéfice pur.
  return o.quantite * o.prix_unitaire - (o.cout_lie ?? 0);
}

export function calculerStats(operations: OperationStat[], inter: Intervalle): { points: PointStat[]; totaux: Totaux } {
  const points = new Map<string, PointStat>(
    cases(inter).map(({ cle, label }) => [cle, { cle, label, depenses: 0, ventes: 0, benefice: 0 }])
  );
  const t = { depenses: 0, ventes: 0, benefice: 0, coutLie: 0, ventesSansAchat: 0, nbAchats: 0, nbVentes: 0 };
  const r = { vendu: 0, ouvert: 0, restant: 0, nbOuverts: 0 };

  for (const o of operations) {
    if (o.date_operation < inter.debut || o.date_operation > inter.fin) continue;
    const point = points.get(cleDe(o.date_operation, inter.granularite));
    const total = o.quantite * o.prix_unitaire;
    if (o.type_operation === "achat") {
      t.depenses += total;
      t.nbAchats += 1;
      const vendus = o.quantite_vendue ?? 0;
      const ouverts = o.quantite_ouverte ?? 0;
      r.vendu += vendus * o.prix_unitaire;
      r.ouvert += ouverts * o.prix_unitaire;
      r.nbOuverts += ouverts;
      // Le reste (encore en stock ou dans le classeur) : ce qui n'est ni vendu ni ouvert.
      r.restant += (o.quantite_restante ?? o.quantite - vendus - ouverts) * o.prix_unitaire;
      if (point) point.depenses += total;
    } else {
      const benefice = beneficeDe(o);
      t.ventes += total;
      t.benefice += benefice;
      t.coutLie += o.cout_lie ?? 0;
      t.ventesSansAchat += (o.quantite - (o.quantite_liee ?? 0)) * o.prix_unitaire;
      t.nbVentes += 1;
      if (point) {
        point.ventes += total;
        point.benefice += benefice;
      }
    }
  }

  return {
    points: [...points.values()].map((p) => ({
      ...p,
      depenses: arrondi(p.depenses),
      ventes: arrondi(p.ventes),
      benefice: arrondi(p.benefice),
    })),
    totaux: {
      depenses: arrondi(t.depenses),
      ventes: arrondi(t.ventes),
      benefice: arrondi(t.benefice),
      coutLie: arrondi(t.coutLie),
      ventesSansAchat: arrondi(t.ventesSansAchat),
      nbAchats: t.nbAchats,
      nbVentes: t.nbVentes,
      ouvert: arrondi(r.ouvert),
      nbOuverts: r.nbOuverts,
      repartition: { vendu: arrondi(r.vendu), ouvert: arrondi(r.ouvert), restant: arrondi(r.restant) },
      // ROI sur les ventes : bénéfice / coût d'acquisition réellement lié aux articles vendus.
      roiVentes: t.coutLie > 0 ? t.benefice / t.coutLie : null,
      // ROI sur tous les achats : bénéfice / investissement total de la période.
      roiAchats: t.depenses > 0 ? t.benefice / t.depenses : null,
    },
  };
}

export type StockCategorie = { categorie: string; quantite: number; valeur: number };

// Valeur actuelle du stock par type d'article (quantité restante × prix d'achat réel du lot).
// Les articles ouverts ne sont plus du stock : quantite_restante les exclut déjà.
export function stockParCategorie(
  lots: { type_libelle: string; quantite_restante: number | null; prix_unitaire: number; afficher_collection?: boolean }[]
): StockCategorie[] {
  const parType = new Map<string, StockCategorie>();
  for (const lot of lots) {
    const q = lot.quantite_restante ?? 0;
    if (q <= 0 || lot.afficher_collection === false) continue;
    const c = parType.get(lot.type_libelle) ?? { categorie: lot.type_libelle, quantite: 0, valeur: 0 };
    c.quantite += q;
    c.valeur = arrondi(c.valeur + q * Number(lot.prix_unitaire));
    parType.set(lot.type_libelle, c);
  }
  return [...parType.values()].sort((a, b) => b.valeur - a.valeur);
}
