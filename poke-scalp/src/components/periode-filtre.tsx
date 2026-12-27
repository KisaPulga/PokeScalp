import { SegmentedControl, SegmentedLinks } from "@/components/segmented";
import { PeriodeSelect } from "@/components/periode-select";
import type { NiveauPeriode, Periode, PeriodeChoisie, SelectPeriode } from "@/lib/periode";
import { paramsPeriode } from "@/lib/periode";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "semaine", label: "Semaine" },
  { value: "mois", label: "Mois" },
  { value: "annee", label: "Année" },
  { value: "tout", label: "Tout" },
] as const satisfies readonly { value: Periode; label: string }[];

// Paramètres d'URL de la période précise (vidés quand on change d'onglet : on repart d'aujourd'hui).
const SANS_CHOIX: Record<NiveauPeriode, null> = { semaine: null, mois: null, annee: null };

// Onglets Semaine / Mois / Année / Tout, puis les listes en cascade (en dessous sur téléphone, à côté sur ordinateur) :
// Semaine → semaine (du mois choisi) + mois + année ; Mois → mois + année ; Année → année.
// href(changes) : lien vers la page avec ces paramètres changés (les autres filtres gardés) ;
// onChange(changes) : à la place, quand la page se met à jour sans le serveur (dashboard).
export function PeriodeFiltre({
  periode,
  selects,
  href,
  onChange,
}: {
  periode: Periode;
  selects: SelectPeriode[];
} & (
  | { href: (changes: Record<string, string | null>) => string; onChange?: undefined }
  | { href?: undefined; onChange: (changes: Record<string, string | null>) => void }
)) {
  return (
    <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
      {onChange ? (
        <SegmentedControl
          label="Période"
          options={OPTIONS}
          value={periode}
          onChange={(p) => onChange({ ...SANS_CHOIX, periode: p })}
        />
      ) : (
        <SegmentedLinks
          label="Période"
          options={OPTIONS}
          value={periode}
          href={(p) => href({ ...SANS_CHOIX, periode: p })}
        />
      )}
      {selects.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {selects.map((s) => (
            <PeriodeSelect
              key={s.niveau}
              label={`Choisir : ${s.label.toLowerCase()}`}
              valeur={s.valeur}
              className={cn(s.niveau === "semaine" && "col-span-2", s.niveau === "annee" && selects.length === 1 && "col-span-2")}
              {...(onChange
                ? {
                    options: s.options,
                    onChoisir: (cle: string) => {
                      const option = s.options.find((o) => o.cle === cle);
                      if (option) onChange(paramsPeriode(periode, option.choisie));
                    },
                  }
                : { options: s.options.map((o) => ({ cle: o.cle, label: o.label, href: href(paramsPeriode(periode, o.choisie)) })) })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Paramètres d'URL à garder pour la période affichée (ex. semaine + mois + année).
export function paramsCourants(periode: Periode, choisie: PeriodeChoisie): Record<string, string | undefined> {
  const p = paramsPeriode(periode, choisie);
  return { semaine: p.semaine ?? undefined, mois: p.mois ?? undefined, annee: p.annee ?? undefined };
}
