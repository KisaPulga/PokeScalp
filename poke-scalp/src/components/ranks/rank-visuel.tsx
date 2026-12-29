import Image from "next/image";
import { RANKS, progression, type Rank } from "@/lib/ranks";
import { cn } from "@/lib/utils";

// alt vide : le nom du niveau est toujours écrit à côté.
export function RankLogo({ rank, className }: { rank: Rank; className?: string }) {
  return (
    <Image
      src={`/ranks/${rank.cle}.svg`}
      alt=""
      width={160}
      height={160}
      unoptimized
      className={cn("shrink-0 object-contain", className)}
    />
  );
}

// Niveau d'une personne ; sans niveau, le premier à décrocher, en gris.
export function NiveauLogo({ rank, className }: { rank: Rank | null; className?: string }) {
  return <RankLogo rank={rank ?? RANKS[0]} className={cn(className, !rank && "opacity-40 grayscale")} />;
}

// Barre d'expérience, toujours dans l'or de l'app : part du seuil déjà atteinte.
export function RankBarre({
  benefice,
  seuil,
  label,
  className,
}: {
  benefice: number;
  seuil: number;
  label: string;
  className?: string;
}) {
  const part = progression(benefice, seuil);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.floor(part * 100)}
      className={cn("h-2 overflow-hidden rounded-full bg-foreground/10", className)}
    >
      <div className="fond-or h-full rounded-full" style={{ width: `${part * 100}%` }} />
    </div>
  );
}
