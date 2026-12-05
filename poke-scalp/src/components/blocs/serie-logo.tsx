import Image from "next/image";
import { cn } from "@/lib/utils";

// Logo d'une extension ou d'un bloc (images TCGdex, servies telles quelles).
// Sans logo : celui du bloc en filigrane, sinon le nom en texte.
export function SerieLogo({
  logo,
  logoSecours,
  nom,
  className,
  sizes = "200px",
}: {
  logo: string | null;
  logoSecours?: string | null;
  nom: string;
  className?: string;
  sizes?: string;
}) {
  const src = logo ?? logoSecours ?? null;
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden", className)}>
      {src ? (
        <Image
          src={src}
          alt={logo ? nom : ""}
          fill
          unoptimized
          sizes={sizes}
          className={cn("object-contain", !logo && "opacity-40")}
        />
      ) : null}
      {!logo && (
        <span className="relative line-clamp-2 px-2 text-center text-sm font-bold tracking-tight text-foreground/90 drop-shadow">
          {nom}
        </span>
      )}
    </div>
  );
}

// Petit symbole d'extension (icône), ou son code (ex. PBL).
export function SerieSymbole({ symbole, code }: { symbole: string | null; code: string | null }) {
  if (code) {
    return (
      <span className="rounded border border-border px-1 font-mono text-[10px] leading-4 font-semibold text-muted-foreground">
        {code}
      </span>
    );
  }
  if (!symbole) return null;
  return <Image src={symbole} alt="" width={14} height={14} unoptimized className="size-3.5 object-contain opacity-80" />;
}
