// Périodes choisissables (dashboard, historique) : une semaine (du lundi au dimanche) ou un mois précis, les 12 derniers
// mois ou une année précise. Fonctions pures ; les dates sont des chaînes ISO « AAAA-MM-JJ ».

export const PERIODES = ["semaine", "mois", "annee", "tout"] as const;
export type Periode = (typeof PERIODES)[number];

// Période précise choisie (chaque valeur peut manquer : on prend alors celle d'aujourd'hui).
export type ChoixPeriode = { semaine?: string; mois?: string; annee?: number };
// Période précise retenue (toujours valide et dans la liste proposée).
// douzeMois : aucune année précise demandée, « Année » montre les 12 derniers mois jusqu'à aujourd'hui.
export type PeriodeChoisie = { semaine: string; mois: string; annee: number; douzeMois: boolean };

export const LABEL_DOUZE_MOIS = "12 derniers mois";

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

// Premier jour des 12 derniers mois : le 2 janvier 2026 pour le 1er janvier 2027 (même calcul dans widget_stats() et
// statistiques_duel()).
export function debutDouzeMois(aujourdhui: string): string {
  const memeJour = `${Number(aujourdhui.slice(0, 4)) - 1}${aujourdhui.slice(4, 10)}`;
  return ajouterJours(memeJour.replace(/-02-29$/, "-02-28"), 1);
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
// avecAnnee = false : « 14 – 20 déc. » (liste des semaines d'un mois, l'année est choisie à côté).
export function labelSemaine(lundi: string, avecAnnee = true): string {
  const dimanche = ajouterJours(lundi, 6);
  const memeMois = lundi.slice(0, 7) === dimanche.slice(0, 7);
  const memeAnnee = lundi.slice(0, 4) === dimanche.slice(0, 4);
  const debut =
    memeMois ? String(Number(lundi.slice(8, 10))) : jourMois(lundi) + (memeAnnee || !avecAnnee ? "" : ` ${lundi.slice(0, 4)}`);
  return `${debut} – ${jourMois(dimanche)}${avecAnnee ? ` ${dimanche.slice(0, 4)}` : ""}`;
}

// « Décembre 2026 ».
export function labelMois(mois: string): string {
  return `${MOIS_LONG[Number(mois.slice(5, 7)) - 1]} ${mois.slice(0, 4)}`;
}

// Plage proposée : de la première opération (ou d'aujourd'hui) à aujourd'hui.
function debutPlage(premiereDate: string | null, aujourdhui: string): string {
  return premiereDate && premiereDate < aujourdhui ? premiereDate : aujourdhui;
}

// Années proposées, de la plus récente à la plus ancienne.
export function anneesProposees(premiereDate: string | null, aujourdhui: string): number[] {
  const annees: number[] = [];
  for (let a = Number(aujourdhui.slice(0, 4)); a >= Number(debutPlage(premiereDate, aujourdhui).slice(0, 4)); a--) annees.push(a);
  return annees;
}

// Mois proposés d'une année (« AAAA-MM »), de janvier à décembre, dans la plage.
export function moisProposes(annee: number, premiereDate: string | null, aujourdhui: string): string[] {
  const premier = debutPlage(premiereDate, aujourdhui).slice(0, 7);
  const dernier = aujourdhui.slice(0, 7);
  return Array.from({ length: 12 }, (_, i) => `${annee}-${String(i + 1).padStart(2, "0")}`).filter(
    (m) => m >= premier && m <= dernier
  );
}

// Semaines proposées d'un mois (leur lundi), dans l'ordre : toutes celles qui touchent le mois (une semaine
// à cheval sur deux mois apparaît dans les deux), dans la plage.
export function semainesProposees(mois: string, premiereDate: string | null, aujourdhui: string): string[] {
  const debut = [`${mois}-01`, debutPlage(premiereDate, aujourdhui)].sort()[1];
  const fin = [finDuMois(mois), aujourdhui].sort()[0];
  const semaines: string[] = [];
  if (debut > fin) return semaines;
  for (let l = lundiDe(debut); l <= lundiDe(fin); l = ajouterJours(l, 7)) semaines.push(l);
  return semaines;
}

// Période précise retenue, toujours cohérente : année, puis un mois de cette année, puis une semaine de ce mois.
// Un choix absent ou hors liste est remplacé : la période d'aujourd'hui si elle est proposée, sinon le dernier
// mois de l'année et la première semaine du mois.
export function periodeChoisie(choix: ChoixPeriode, premiereDate: string | null, aujourdhui: string): PeriodeChoisie {
  const annees = anneesProposees(premiereDate, aujourdhui);
  const anneeVoulue = choix.annee ?? Number((choix.mois ?? choix.semaine ?? "").slice(0, 4));
  const annee = annees.includes(anneeVoulue) ? anneeVoulue : Number(aujourdhui.slice(0, 4));

  const moisListe = moisProposes(annee, premiereDate, aujourdhui);
  const moisVoulu = choix.mois ?? choix.semaine?.slice(0, 7);
  const mois =
    moisVoulu && moisListe.includes(moisVoulu)
      ? moisVoulu
      : moisListe.includes(aujourdhui.slice(0, 7))
        ? aujourdhui.slice(0, 7)
        : (moisListe.at(-1) ?? aujourdhui.slice(0, 7));

  const semaines = semainesProposees(mois, premiereDate, aujourdhui);
  const semaine =
    choix.semaine && semaines.includes(choix.semaine)
      ? choix.semaine
      : semaines.includes(lundiDe(aujourdhui))
        ? lundiDe(aujourdhui)
        : (semaines[0] ?? lundiDe(aujourdhui));

  return { semaine, mois, annee, douzeMois: choix.annee === undefined };
}

// Listes affichées sous les onglets : Semaine → semaine + mois + année ; Mois → mois + année ; Année → 12 derniers mois
// ou une année.
// Chaque option donne la période complète à laquelle elle mène (ex. changer d'année garde le même mois si possible).
export type NiveauPeriode = "semaine" | "mois" | "annee";
export type SelectPeriode = {
  niveau: NiveauPeriode;
  label: string;
  valeur: string;
  options: { cle: string; label: string; choisie: PeriodeChoisie }[];
};

export function niveauxDe(periode: Periode): NiveauPeriode[] {
  return periode === "semaine" ? ["semaine", "mois", "annee"] : periode === "mois" ? ["mois", "annee"] : periode === "annee" ? ["annee"] : [];
}

export function selectsPeriode(
  periode: Periode,
  choisie: PeriodeChoisie,
  premiereDate: string | null,
  aujourdhui: string
): SelectPeriode[] {
  const vers = (choix: ChoixPeriode) => periodeChoisie(choix, premiereDate, aujourdhui);
  return niveauxDe(periode).map((niveau) => {
    if (niveau === "annee") {
      const annees = anneesProposees(premiereDate, aujourdhui).map((a) => ({
        cle: String(a),
        label: String(a),
        choisie: vers({ annee: a, mois: `${a}-${choisie.mois.slice(5, 7)}` }),
      }));
      const seule = periode === "annee";
      return {
        niveau,
        label: "Année",
        valeur: seule && choisie.douzeMois ? "douze" : String(choisie.annee),
        options: seule ? [{ cle: "douze", label: LABEL_DOUZE_MOIS, choisie: vers({}) }, ...annees] : annees,
      };
    }
    if (niveau === "mois") {
      return {
        niveau,
        label: "Mois",
        valeur: choisie.mois,
        options: moisProposes(choisie.annee, premiereDate, aujourdhui).map((m) => ({
          cle: m,
          label: MOIS_LONG[Number(m.slice(5, 7)) - 1],
          choisie: vers({ annee: choisie.annee, mois: m }),
        })),
      };
    }
    return {
      niveau,
      label: "Semaine",
      valeur: choisie.semaine,
      options: semainesProposees(choisie.mois, premiereDate, aujourdhui).map((l) => ({
        cle: l,
        label: labelSemaine(l, false),
        choisie: vers({ annee: choisie.annee, mois: choisie.mois, semaine: l }),
      })),
    };
  });
}

// Paramètres d'URL de la période choisie (seulement ceux de la période affichée).
export function paramsPeriode(periode: Periode, choisie: PeriodeChoisie): Record<NiveauPeriode, string | null> {
  const niveaux = niveauxDe(periode);
  return {
    semaine: niveaux.includes("semaine") ? choisie.semaine : null,
    mois: niveaux.includes("mois") ? choisie.mois : null,
    annee: niveaux.includes("annee") && !(periode === "annee" && choisie.douzeMois) ? String(choisie.annee) : null,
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
      return choisie.douzeMois
        ? { debut: debutDouzeMois(aujourdhui), fin: aujourdhui }
        : { debut: `${choisie.annee}-01-01`, fin: `${choisie.annee}-12-31` };
    case "tout":
      return { debut: premiereDate && premiereDate < aujourdhui ? premiereDate : aujourdhui, fin: aujourdhui };
  }
}

// Libellé de la période choisie (« Semaine du 14 – 20 déc. 2026 », « Décembre 2026 », « 12 derniers mois », « Année 2026 »).
export function labelPeriode(periode: Periode, choisie: PeriodeChoisie): string {
  switch (periode) {
    case "semaine":
      return `Semaine du ${labelSemaine(choisie.semaine)}`;
    case "mois":
      return labelMois(choisie.mois);
    case "annee":
      return choisie.douzeMois ? LABEL_DOUZE_MOIS : `Année ${choisie.annee}`;
    case "tout":
      return "Depuis le début";
  }
}
