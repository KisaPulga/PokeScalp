// Scan d'une carte : ce que l'IA lit sur la photo, et la recherche de la carte dans le catalogue (fonctions pures).
import type { Langue } from "./langue";
import type { PhotoCatalogue } from "./photo";

// Partagés par tous les utilisateurs. La limite est tenue par la base (utiliser_scan) : changer les deux ensemble.
export const SCANS_PAR_JOUR = 210;
// Champ de la photo dans l'envoi (FormData).
export const PHOTO_SCAN = "photo";
// Au-delà, l'écran deviendrait une liste à fouiller : la saisie à la main est plus rapide.
export const MAX_PROPOSITIONS = 4;

export type LectureCarte = { nom: string | null; numero: string | null; code: string | null; langue: Langue };

// Carte proposée après un scan : la photo du catalogue et son extension.
export type CarteScannee = { photo: PhotoCatalogue; id_serie: string; serie_nom: string; langue: Langue };
// attente : les IA sont débordées, secondes avant de pouvoir réessayer (rien n'est compté).
export type ReponseScan<C = CarteScannee> = { attente: number } | ResultatScan<C>;
export type ResultatScan<C = CarteScannee> = { cartes: C[]; lue: string | null; restants: number };
// « Prix rapide » : tendance Cardmarket toutes langues, null si la carte n'a pas de prix.
export type CartePrix = CarteScannee & { prix: number | null };

export const cleCarte = (carte: CarteScannee) => `${carte.id_serie}|${carte.langue}|${carte.photo.id}`;

export type SerieScan = {
  code: string | null;
  japonaise: boolean;
  tcgdex_id: string | null;
  tcgdex_complement: string | null;
};

// Promos sans total : le numéro porte le nom de l'extension (SWSH041, SM210, XY84...).
const PROMOS: Record<string, string> = { SWSH: "swshp", SM: "smp", XY: "xyp", BW: "bwp", DP: "dpp", HGSS: "hgssp" };
const SERIES_PROMO = new Set([...Object.values(PROMOS), "svp", "mep"]);
const NUMERO_PROMO = /^(SWSH|SM|XY|BW|DP|HGSS)\s*\d{1,3}$/i;

const lettres = (texte: string) =>
  texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");

// « 007/100 » -> « 7 », « TG05/TG30 » -> « tg5 », « SWSH041 » -> « swsh41 ».
export function numeroSimple(numero: string): string {
  return numero.split("/")[0].replace(/\s/g, "").replace(/(^|\D)0+(?=\d)/g, "$1").toLowerCase();
}

// « 117/128 » -> 128, « TG12/TG30 » -> 30.
function totalDe(numero: string): number | null {
  const total = numero.split("/")[1]?.match(/\d+/)?.[0];
  return total ? Number(total) : null;
}

// Le code du petit cadre, souvent lu avec la langue ou la lettre voisine (« J 30C FR », « OBFFR »).
function porteCode(serie: SerieScan, lu: string | null): boolean {
  if (!serie.code || !lu) return false;
  const code = serie.code.toUpperCase();
  return lu.toUpperCase().split(/[^A-Z0-9]+/).some((mot) => mot === code || mot === `${code}FR` || mot === `${code}EN`);
}

// Numéro de promo rangé dans le code par l'IA (Pyroli SWSH041) : remis à sa place.
export function corrigerLecture(lecture: LectureCarte): LectureCarte {
  const code = lecture.code?.trim() ?? "";
  return !lecture.numero?.includes("/") && NUMERO_PROMO.test(code) ? { ...lecture, numero: code, code: null } : lecture;
}

// Extensions où chercher la carte. totaux : nombre de cartes imprimé sur les cartes de chaque extension TCGdex.
export function seriesPossibles<S extends SerieScan>(series: S[], { numero, code, langue }: LectureCarte, totaux: Map<string, number>): S[] {
  const deLangue = series.filter((s) => s.japonaise === (langue === "ja"));
  const promo = numero?.trim().match(NUMERO_PROMO)?.[1].toUpperCase();
  if (promo) return deLangue.filter((s) => s.tcgdex_id === PROMOS[promo]);
  const parCode = deLangue.filter((s) => porteCode(s, code));
  if (parCode.length > 0) return parCode;
  const total = numero ? totalDe(numero) : null;
  // Un numéro seul (« 041 ») : sûrement une promo, dont le début n'a pas été lu.
  if (total === null) return numero ? deLangue.filter((s) => s.tcgdex_id !== null && SERIES_PROMO.has(s.tcgdex_id)) : [];
  return deLangue.filter((s) => [s.tcgdex_id, s.tcgdex_complement].some((id) => id !== null && totaux.get(id) === total));
}

// Même Pokémon : « Mewtwo » et « Mewtwo-ex », « Evoli » et « Évoli ».
function memeNom(photo: PhotoCatalogue, nom: string): boolean {
  const lu = lettres(nom);
  return lu.length > 1 && [photo.nom, photo.alias ?? ""].map(lettres).some((n) => n.length > 1 && (n.startsWith(lu) || lu.startsWith(n)));
}

// Dans l'ordre : le numéro et le nom lus ; le nom et le numéro sans son début (« 041 » lu pour « SWSH041 ») ; le numéro
// seul. Sans numéro : par le nom.
export function choisirCartes<C extends { photo: PhotoCatalogue }>(cartes: C[], { nom, numero }: LectureCarte): C[] {
  const duNom = nom ? cartes.filter((c) => memeNom(c.photo, nom)) : [];
  if (!numero) return duNom.slice(0, MAX_PROPOSITIONS);
  const cherche = numeroSimple(numero);
  const duNumero = (c: C) => c.photo.numero !== null && numeroSimple(c.photo.numero) === cherche;
  const sansDebut = (c: C) => c.photo.numero !== null && numeroSimple(c.photo.numero).replace(/^[a-z]+/, "") === cherche;
  const listes = [duNom.filter(duNumero), duNom.filter(sansDebut), cartes.filter(duNumero)];
  return (listes.find((l) => l.length > 0) ?? []).slice(0, MAX_PROPOSITIONS);
}
