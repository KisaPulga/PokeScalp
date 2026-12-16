import { SegmentedLinks } from "@/components/segmented";
import { PeriodeSelect } from "@/components/periode-select";
import type { OptionPeriode, Periode, PeriodeChoisie } from "@/lib/periode";

const OPTIONS = [
  { value: "semaine", label: "Semaine" },
  { value: "mois", label: "Mois" },
  { value: "annee", label: "Année" },
  { value: "tout", label: "Tout" },
] as const satisfies readonly { value: Periode; label: string }[];

const SELECT_LABEL = { semaine: "Choisir la semaine", mois: "Choisir le mois", annee: "Choisir l'année" } as const;

// Paramètres d'URL de la période précise choisie (vides quand on change de période).
export const PARAMS_PERIODE = { semaine: null, mois: null, annee: null } as const;

// Valeur précise de la période (clé de l'option et paramètre d'URL).
export function valeurPeriode(periode: Periode, choisie: PeriodeChoisie): string | undefined {
  return periode === "semaine" ? choisie.semaine : periode === "mois" ? choisie.mois : periode === "annee" ? String(choisie.annee) : undefined;
}

// Onglets Semaine / Mois / Année / Tout, et pour les trois premiers une liste pour choisir laquelle.
// href(changes) : lien vers la page avec ces paramètres changés (les autres filtres gardés).
export function PeriodeFiltre({
  periode,
  choisie,
  options,
  href,
}: {
  periode: Periode;
  choisie: PeriodeChoisie;
  options: OptionPeriode[];
  href: (changes: Record<string, string | null>) => string;
}) {
  const valeur = valeurPeriode(periode, choisie);
  return (
    <>
      <SegmentedLinks
        label="Période"
        options={OPTIONS}
        value={periode}
        href={(p) => href({ ...PARAMS_PERIODE, periode: p })}
      />
      {periode !== "tout" && valeur !== undefined && options.length > 0 && (
        <PeriodeSelect
          label={SELECT_LABEL[periode]}
          valeur={valeur}
          liens={options.map((o) => ({ ...o, href: href({ ...PARAMS_PERIODE, [periode]: o.cle }) }))}
        />
      )}
    </>
  );
}
