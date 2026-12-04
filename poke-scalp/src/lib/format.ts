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
