// Périodes choisissables (dashboard, historique) : une semaine (du lundi au dimanche), un mois ou une année
// précis. Fonctions pures ; les dates sont des chaînes ISO « AAAA-MM-JJ ».

export const PERIODES = ["semaine", "mois", "annee", "tout"] as const;
export type Periode = (typeof PERIODES)[number];

// Période précise choisie (chaque valeur peut manquer : on prend alors celle d'aujourd'hui).
export type ChoixPeriode = { semaine?: string; mois?: string; annee?: number };
// Période précise retenue (toujours valide et dans la liste proposée).
export type PeriodeChoisie = { semaine: string; mois: string; annee: number };

export type OptionPeriode = { cle: string; label: string };

const JOUR = 86_400_000;
const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS_LONG = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

function versDate(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`);
}
export function ajouterJours(iso: string, n: number): string {
  return new Date(versDate(iso).getTime() + n * JOUR).toISOString().slice(0, 10);
}

// Lundi de la semaine d'une date.
export function lundiDe(iso: string): string {
  const jour = versDate(iso).getUTCDay(); // 0 = dimanche
  return ajouterJours(iso, -((jour + 6) % 7));
}

// Dernier jour d'un mois « AAAA-MM ».
export function finDuMois(mois: string): string {
  const [a, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}

function jourMois(iso: string): string {
  return `${Number(iso.slice(8, 10))} ${MOIS_COURT[Number(iso.slice(5, 7)) - 1]}`;
}

// « 14 – 20 déc. 2026 », ou « 29 déc. 2025 – 4 janv. 2026 » à cheval sur deux années.
export function labelSemaine(lundi: string): string {
  const dimanche = ajouterJours(lundi, 6);
  const memeMois = lundi.slice(0, 7) === dimanche.slice(0, 7);
  const memeAnnee = lundi.slice(0, 4) === dimanche.slice(0, 4);
  const debut = memeMois ? String(Number(lundi.slice(8, 10))) : jourMois(lundi) + (memeAnnee ? "" : ` ${lundi.slice(0, 4)}`);
  return `${debut} – ${jourMois(dimanche)} ${dimanche.slice(0, 4)}`;
}

// « Décembre 2026 ».
export function labelMois(mois: string): string {
  return `${MOIS_LONG[Number(mois.slice(5, 7)) - 1]} ${mois.slice(0, 4)}`;
}

// Choix proposés, du plus récent au plus ancien : de la première opération (ou aujourd'hui) à aujourd'hui.
export function optionsPeriode(periode: Periode, premiereDate: string | null, aujourdhui: string): OptionPeriode[] {
  const debut = premiereDate && premiereDate < aujourdhui ? premiereDate : aujourdhui;
  const options: OptionPeriode[] = [];
  if (periode === "semaine") {
    for (let l = lundiDe(aujourdhui); l >= lundiDe(debut); l = ajouterJours(l, -7)) options.push({ cle: l, label: labelSemaine(l) });
  } else if (periode === "mois") {
    let a = Number(aujourdhui.slice(0, 4));
    let m = Number(aujourdhui.slice(5, 7));
    const premier = debut.slice(0, 7);
    for (;;) {
      const cle = `${a}-${String(m).padStart(2, "0")}`;
      options.push({ cle, label: labelMois(cle) });
      if (cle <= premier) break;
      m -= 1;
      if (m < 1) {
        m = 12;
        a -= 1;
      }
    }
  } else if (periode === "annee") {
    for (let a = Number(aujourdhui.slice(0, 4)); a >= Number(debut.slice(0, 4)); a--) options.push({ cle: String(a), label: String(a) });
  }
  return options;
}

// Période précise retenue : le choix s'il est proposé, sinon la semaine / le mois / l'année d'aujourd'hui.
export function periodeChoisie(choix: ChoixPeriode, premiereDate: string | null, aujourdhui: string): PeriodeChoisie {
  const garde = (periode: Periode, valeur: string | undefined, defaut: string) =>
    valeur && optionsPeriode(periode, premiereDate, aujourdhui).some((o) => o.cle === valeur) ? valeur : defaut;
  return {
    semaine: garde("semaine", choix.semaine, lundiDe(aujourdhui)),
    mois: garde("mois", choix.mois, aujourdhui.slice(0, 7)),
    annee: Number(garde("annee", choix.annee === undefined ? undefined : String(choix.annee), aujourdhui.slice(0, 4))),
  };
}

// Bornes (incluses) de la période ; « tout » : de la première opération à aujourd'hui.
export function bornesPeriode(
  periode: Periode,
  choisie: PeriodeChoisie,
  aujourdhui: string,
  premiereDate: string | null
): { debut: string; fin: string } {
  switch (periode) {
    case "semaine":
      return { debut: choisie.semaine, fin: ajouterJours(choisie.semaine, 6) };
    case "mois":
      return { debut: `${choisie.mois}-01`, fin: finDuMois(choisie.mois) };
    case "annee":
      return { debut: `${choisie.annee}-01-01`, fin: `${choisie.annee}-12-31` };
    case "tout":
      return { debut: premiereDate && premiereDate < aujourdhui ? premiereDate : aujourdhui, fin: aujourdhui };
  }
}

// Libellé de la période choisie (« Semaine du 14 – 20 déc. 2026 », « Décembre 2026 », « 2026 »).
export function labelPeriode(periode: Periode, choisie: PeriodeChoisie): string {
  switch (periode) {
    case "semaine":
      return `Semaine du ${labelSemaine(choisie.semaine)}`;
    case "mois":
      return labelMois(choisie.mois);
    case "annee":
      return `Année ${choisie.annee}`;
    case "tout":
      return "Depuis le début";
  }
}
