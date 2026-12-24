import Link from "next/link";
import { LienEnCours } from "@/components/lien-en-cours";
import { cn } from "@/lib/utils";

export type SegmentOption<V extends string> = { value: V; label: string };

const listClass = "inline-flex w-full items-center rounded-lg bg-muted p-[3px] sm:w-fit";
const itemClass =
  "flex h-8 flex-1 items-center justify-center rounded-md border border-transparent px-2 text-sm sm:px-4 font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50";
const activeClass = "border-primary/40 bg-primary/12 text-primary shadow-sm";

// Choix exclusif sous forme de boutons (formulaires).
export function SegmentedControl<V extends string>({
  options,
  value,
  onChange,
  disabled,
  label,
  className,
}: {
  options: readonly SegmentOption<V>[];
  value: V;
  onChange: (value: V) => void;
  disabled?: boolean;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn(listClass, className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled && !active}
            onClick={() => onChange(option.value)}
            className={cn(itemClass, "h-9 md:h-8", active && activeClass)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

// Même apparence, mais chaque option est un lien (filtres gardés dans l'URL). prefetch : les autres choix sont
// préparés d'avance ; l'option touchée s'allume dès le clic, et l'ancienne s'éteint.
export function SegmentedLinks<V extends string>({
  options,
  value,
  href,
  label,
  className,
}: {
  options: readonly SegmentOption<V>[];
  value: V;
  href: (value: V) => string;
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn(listClass, "group/segments", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Link
            key={option.value}
            href={href(option.value)}
            scroll={false}
            prefetch={active ? "auto" : true}
            aria-current={active ? "page" : undefined}
            className={cn(
              itemClass,
              "has-data-en-cours:border-primary/40 has-data-en-cours:bg-primary/12 has-data-en-cours:text-primary",
              active && activeClass,
              active &&
                "group-has-data-en-cours/segments:border-transparent group-has-data-en-cours/segments:bg-transparent group-has-data-en-cours/segments:text-muted-foreground group-has-data-en-cours/segments:shadow-none"
            )}
          >
            {option.label}
            <LienEnCours />
          </Link>
        );
      })}
    </nav>
  );
}
