import { type Couleur, type Forme, symboleDe } from "@/lib/symbole-rarete";

const TEINTES: Record<Exclude<Couleur, "noir" | "arc">, string> = {
  blanc: "#f1f5f9",
  or: "#fbbf24",
  rose: "#f0529c",
  vert: "#34d399",
  violet: "#b45cf0",
  rouge: "#ef4444",
  bleu: "#3b82f6",
};
const ETOILE = "M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z";
const TRACES: Record<Exclude<Forme["forme"], "rond" | "pikachu">, string> = {
  etoile: ETOILE,
  losange: "M12 2.5 21.5 12 12 21.5 2.5 12z",
  eclat: "M12 .8 15 9l8.2 3L15 15l-3 8.2L9 15 .8 12 9 9z",
};

function Dessin({ forme, couleur, vide }: Forme) {
  // Étoile multicolore : un dégradé CSS découpé, sans identifiant SVG à partager dans la page.
  if (couleur === "arc") {
    return (
      <span
        className="block size-4 shrink-0"
        style={{
          background: "conic-gradient(#f87171, #fbbf24, #34d399, #38bdf8, #a78bfa, #f472b6, #f87171)",
          clipPath: "polygon(50% 5%, 63% 36%, 97% 39%, 71% 61%, 79% 94%, 50% 76%, 21% 94%, 29% 61%, 3% 39%, 37% 36%)",
        }}
      />
    );
  }
  if (forme === "pikachu") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-5 shrink-0">
        <path d="M1.2 2.2C5 3 8 6 9 9.2a9 9 0 0 1 6 0C16 6 19 3 22.8 2.2 22.6 7 20.5 10 18 11.600A7 6.6 0 1 1 6 11.600C3.5 10 1.4 7 1.2 2.200z" fill={TEINTES.or} />
        <path d="M1.2 2.200C3 2.6 4.7 3.5 6 4.700L2.8 7.300C1.9 5.8 1.3 4 1.2 2.200zM22.8 2.200C21 2.6 19.3 3.5 18 4.700l3.2 2.600c.9-1.5 1.5-3.3 1.6-5.100z" fill="#0b0f1e" stroke={TEINTES.or} strokeWidth=".6" />
        <circle cx="9" cy="14" r="1.3" fill="#0b0f1e" />
        <circle cx="15" cy="14" r="1.3" fill="#0b0f1e" />
        <circle cx="7" cy="17.3" r="1.5" fill="#ef4444" />
        <circle cx="17" cy="17.3" r="1.5" fill="#ef4444" />
      </svg>
    );
  }
  const teinte = couleur === "noir" ? "#0b0f1e" : TEINTES[couleur];
  const trait = { fill: vide ? "none" : teinte, stroke: couleur === "noir" ? "#cbd5e1" : teinte, strokeWidth: 2, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="-1 -1 26 26" className="size-4 shrink-0">
      {forme === "rond" ? <circle cx="12" cy="12" r="8.5" {...trait} /> : <path d={TRACES[forme]} {...trait} />}
    </svg>
  );
}

// Symbole imprimé sur les cartes. Décoratif : le nom de la rareté est donné à côté, ou par le bouton qui le contient.
export function SymboleRarete({ rarete }: { rarete: string }) {
  const { formes, lettres } = symboleDe(rarete);
  return (
    <span aria-hidden className="inline-flex items-center gap-0.5">
      {formes.map((f, i) => (
        <Dessin key={i} {...f} />
      ))}
      {lettres && <span className="text-xs font-semibold">{lettres}</span>}
    </span>
  );
}
