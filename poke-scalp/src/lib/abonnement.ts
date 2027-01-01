// Abonnements au mois (ex. un Discord d'achats). Fonctions pures ; les dates sont des chaînes ISO « AAAA-MM-JJ ».
import { arrondi } from "./fifo";
import { finDuMois } from "./periode";

export type Abonnement = {
  id_abonnement: string;
  nom: string;
  prix_mois: number;
  // Premier paiement ; les suivants tombent le même jour de chaque mois, jusqu'à date_fin comprise.
  date_debut: string;
  date_fin: string | null;
};

// Nombre de paiements entre deux dates comprises. Le 31, un mois plus court est payé son dernier jour.
export function nbPaiements({ date_debut, date_fin }: Pick<Abonnement, "date_debut" | "date_fin">, debut: string, fin: string): number {
  const dernier = date_fin && date_fin < fin ? date_fin : fin;
  const jour = date_debut.slice(8, 10);
  let [annee, mois] = date_debut.split("-").map(Number);
  let n = 0;
  for (;;) {
    const m = `${annee}-${String(mois).padStart(2, "0")}`;
    const paiement = [`${m}-${jour}`, finDuMois(m)].sort()[0];
    if (paiement > dernier) return n;
    if (paiement >= debut) n++;
    if (++mois > 12) {
      mois = 1;
      annee++;
    }
  }
}

// Total payé sur une période (sans debut : depuis le premier paiement), jamais après aujourd'hui.
export function totalAbonnements(abonnements: Abonnement[], aujourdhui: string, debut = "", fin = aujourdhui): number {
  const limite = fin < aujourdhui ? fin : aujourdhui;
  return arrondi(abonnements.reduce((s, a) => s + a.prix_mois * nbPaiements(a, debut, limite), 0));
}

export function estTermine({ date_fin }: Pick<Abonnement, "date_fin">, aujourdhui: string): boolean {
  return date_fin !== null && date_fin < aujourdhui;
}
