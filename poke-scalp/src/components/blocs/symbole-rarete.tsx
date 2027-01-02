import { useId } from "react";

import { type Couleur, type Forme, symboleDe } from "@/lib/symbole-rarete";

const FOND = "#0b0f1e";
const TEINTES: Record<Exclude<Couleur, "noir" | "arc" | "duo" | "metal">, string> = {
  blanc: "#f1f5f9",
  or: "#fbbf24",
  rose: "#f0529c",
  vert: "#34d399",
};
// Dégradés en diagonale : couleur et position de chaque étape.
const DEGRADES: Partial<Record<Couleur, [string, number][]>> = {
  arc: [["#f87171", 0], ["#fbbf24", 0.25], ["#34d399", 0.5], ["#38bdf8", 0.7], ["#c084fc", 1]],
  // Coupée en deux, comme sur les cartes de Mew et de Mewtwo.
  duo: [["#2fb391", 0], ["#2fb391", 0.5], ["#a33fc4", 0.5], ["#a33fc4", 1]],
  // Or brillant des bordures de la Collection Classique.
  metal: [["#b8860b", 0], ["#e0b020", 0.35], ["#fff6c8", 0.5], ["#f2c230", 0.65], ["#a87408", 1]],
};
const ETOILE = "M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z";
const TRACES = {
  etoile: ETOILE,
  losange: "M12 2.5 21.5 12 12 21.5 2.5 12z",
  eclat: "M12 .8 15 9l8.2 3L15 15l-3 8.2L9 15 .8 12 9 9z",
};

// Points brillants de l'étoile dorée, en quinconce.
const PAILLETTES = Array.from({ length: 10 }, (_, ligne) =>
  Array.from({ length: 10 }, (_, i) => [2 + (ligne % 2) + i * 2.1, 3 + ligne * 2.1] as const)
).flat();

// Les trois lobes s'emboîtent : chacun passe sur le suivant, le rouge est donc redessiné sur sa moitié gauche.
function Rvb({ id }: { id: string }) {
  const lobe = { r: 7.4, stroke: FOND, strokeWidth: 0.6 };
  return (
    <>
      <clipPath id={`${id}-gauche`}>
        <path d="M0 0h12v24H0z" />
      </clipPath>
      <circle cx="12" cy="7.6" fill="#ef4444" {...lobe} />
      <circle cx="16.4" cy="15.4" fill="#3b6ff0" {...lobe} />
      <circle cx="7.6" cy="15.4" fill="#3fb950" {...lobe} />
      <circle cx="12" cy="7.6" fill="#ef4444" {...lobe} clipPath={`url(#${id}-gauche)`} />
      <path d="M12 10.4l2.6 4.4H9.4z" fill="#f1f5f9" stroke="#f1f5f9" strokeWidth="2.4" strokeLinejoin="round" />
    </>
  );
}

function Pikachu() {
  return (
    <>
      <path d="M1.2 2.2C5 3 8 6 9 9.2a9 9 0 0 1 6 0C16 6 19 3 22.8 2.2 22.6 7 20.5 10 18 11.6A7 6.6 0 1 1 6 11.6C3.5 10 1.4 7 1.2 2.2z" fill={TEINTES.or} />
      <path d="M1.2 2.2C3 2.6 4.7 3.5 6 4.7L2.8 7.3C1.9 5.8 1.3 4 1.2 2.2zM22.8 2.2C21 2.6 19.3 3.5 18 4.7l3.2 2.6c.9-1.5 1.5-3.3 1.6-5.1z" fill={FOND} stroke={TEINTES.or} strokeWidth=".6" />
      <circle cx="9" cy="14" r="1.3" fill={FOND} />
      <circle cx="15" cy="14" r="1.3" fill={FOND} />
      <circle cx="7" cy="17.3" r="1.5" fill="#ef4444" />
      <circle cx="17" cy="17.3" r="1.5" fill="#ef4444" />
    </>
  );
}

function Dessin({ id, forme, couleur, vide }: Forme & { id: string }) {
  if (forme === "pikachu") return <Pikachu />;
  if (forme === "rvb") return <Rvb id={id} />;
  const degrade = DEGRADES[couleur];
  const teinte = degrade ? `url(#${id})` : couleur === "noir" ? "#cbd5e1" : TEINTES[couleur as keyof typeof TEINTES];
  const trait = { fill: vide || couleur === "noir" ? FOND : teinte, stroke: teinte, strokeWidth: 2, strokeLinejoin: "round" as const };
  return (
    <>
      {degrade && (
        <linearGradient id={id} x1="0" y1=".1" x2="1" y2=".9">
          {degrade.map(([c, position], i) => (
            <stop key={i} offset={position} stopColor={c} />
          ))}
        </linearGradient>
      )}
      {forme === "rond" ? (
        <circle cx="12" cy="12" r="8.5" {...trait} />
      ) : (
        <>
          {/* Liseré sombre : deux étoiles superposées restent bien distinctes. */}
          <path d={TRACES[forme]} fill={FOND} stroke={FOND} strokeWidth="5" strokeLinejoin="round" />
          <path d={TRACES[forme]} {...trait} />
        </>
      )}
      {couleur === "metal" && (
        <>
          <clipPath id={`${id}-etoile`}>
            <path d={ETOILE} />
          </clipPath>
          <g clipPath={`url(#${id}-etoile)`} fill="#fffbe0" opacity=".8">
            {PAILLETTES.map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r=".5" />
            ))}
          </g>
          <path d="M19.5 .2l1.1 3.2 3.2 1.1-3.2 1.1-1.1 3.2-1.1-3.2-3.2-1.1 3.2-1.1z" fill="#fffbe6" />
        </>
      )}
    </>
  );
}

// Décalage entre deux formes, comme sur les cartes : elles se chevauchent un peu, l'une plus bas que l'autre.
const PAS = 16;
const DESCENTE = 5;

// Symbole imprimé sur les cartes. Décoratif : le nom de la rareté est donné à côté, ou par le bouton qui le contient.
export function SymboleRarete({ rarete }: { rarete: string }) {
  const id = useId();
  const { formes, lettres } = symboleDe(rarete);
  const largeur = 26 + (formes.length - 1) * PAS;
  const hauteur = formes.length > 1 ? 26 + DESCENTE : 26;
  const echelle = formes.length > 1 ? 0.64 : 0.7;
  return (
    <span aria-hidden className="inline-flex items-center gap-0.5">
      {formes.length > 0 && (
        <svg viewBox={`-1 -1 ${largeur} ${hauteur}`} width={largeur * echelle} height={hauteur * echelle} className="shrink-0">
          {formes.map((f, i) => (
            <g key={i} transform={`translate(${i * PAS} ${i % 2 ? DESCENTE : 0})`}>
              <Dessin id={`${id}-${i}`} {...f} />
            </g>
          ))}
        </svg>
      )}
      {lettres && <span className="text-xs font-semibold">{lettres}</span>}
    </span>
  );
}
