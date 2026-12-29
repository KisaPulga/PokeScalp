// Formatage d'affichage (français, euros).

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export function formatEuro(value: number): string {
  return euro.format(value);
}

// Montant signé : "+12,00 €" / "−3,50 €".
export function formatEuroSigne(value: number): string {
  const s = euro.format(Math.abs(value));
  if (value > 0) return `+${s}`;
  if (value < 0) return `−${s}`;
  return s;
}

// "2026-12-05" -> "05 déc. 2026". La date est lue en UTC pour ne pas décaler d'un jour.
export function formatDate(isoDate: string): string {
  return dateCourte.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

const dateMini = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" });

// "2026-12-05" -> "05/12/26" : pour les tuiles, où la place manque.
export function formatDateMini(isoDate: string): string {
  return dateMini.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

const dateLongue = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// Ex. « 29 décembre 2026 ».
export function formatDateLongue(isoDate: string): string {
  return dateLongue.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

const moisAnnee = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });

// "2026-11-06" -> "nov. 2026".
export function formatMois(isoDate: string): string {
  return moisAnnee.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

// Date du jour au format AAAA-MM-JJ, dans le fuseau du navigateur.
export function aujourdhui(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const jj = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${jj}`;
}

export function pluriel(n: number, singulier: string, plurielForme = `${singulier}s`): string {
  return `${n} ${n > 1 ? plurielForme : singulier}`;
}

const euroCompact = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});
const pourcent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });

// "1,2 k €" : pour les axes des graphiques.
export function formatEuroCompact(value: number): string {
  return euroCompact.format(value);
}

// 0.256 -> "+25,6 %"
export function formatPourcent(value: number): string {
  return pourcent.format(value);
}

const part = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 });

// Part d'un total, sans signe : « 19 % ».
export function formatPart(value: number): string {
  return part.format(value);
}
