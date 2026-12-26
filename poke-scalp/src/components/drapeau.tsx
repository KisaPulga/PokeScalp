import { LANGUE_LABEL, type Langue } from "@/lib/langue";
import { cn } from "@/lib/utils";

// Drapeau de la langue d'un article. Dessiné (et pas en emoji) : Windows n'affiche pas les drapeaux emoji.
// muet : la langue est déjà écrite à côté.
export function Drapeau({ langue, muet = false, className }: { langue: Langue; muet?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 30 20"
      className={cn("h-3.5 w-[1.3125rem] shrink-0 rounded-[2px] ring-1 ring-white/20", className)}
      {...(muet ? { "aria-hidden": true } : { role: "img", "aria-label": LANGUE_LABEL[langue] })}
    >
      {langue === "fr" && (
        <>
          <path fill="#fff" d="M0 0h30v20H0z" />
          <path fill="#0055a4" d="M0 0h10v20H0z" />
          <path fill="#ef4135" d="M20 0h10v20H20z" />
        </>
      )}
      {langue === "en" && (
        <>
          <path fill="#012169" d="M0 0h30v20H0z" />
          <path stroke="#fff" strokeWidth="4" d="m0 0 30 20M30 0 0 20" />
          <path stroke="#c8102e" strokeWidth="1.6" d="m0 0 30 20M30 0 0 20" />
          <path stroke="#fff" strokeWidth="6.6" d="M15 0v20M0 10h30" />
          <path stroke="#c8102e" strokeWidth="4" d="M15 0v20M0 10h30" />
        </>
      )}
      {langue === "ja" && (
        <>
          <path fill="#fff" d="M0 0h30v20H0z" />
          <circle cx="15" cy="10" r="6" fill="#bc002d" />
        </>
      )}
    </svg>
  );
}
