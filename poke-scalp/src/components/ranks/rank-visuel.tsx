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

// Pokémon entouré de son aura, de la couleur du niveau. L'image fait deux fois sa taille et déborde tout autour. L'aura est
// déjà dessinée dedans : calculée par le navigateur (drop-shadow), elle est coupée net sur iPhone.
export function RankAura({ rank, className }: { rank: Rank; className?: string }) {
  return (
    <div className={cn("relative shrink-0", className)}>
      <Image
        src={`/ranks/${rank.cle}-aura.webp`}
        alt=""
        width={480}
        height={480}
        unoptimized
        loading="eager"
        className="pointer-events-none absolute -inset-1/2 size-[200%] max-w-none"
      />
    </div>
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
