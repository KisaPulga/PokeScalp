import Link from "next/link";
import { cn } from "@/lib/utils";

export type SegmentOption<V extends string> = { value: V; label: string };

const listClass = "inline-flex w-full items-center rounded-lg bg-muted p-[3px] sm:w-fit";
const itemClass =
  "flex h-8 flex-1 items-center justify-center rounded-md border border-transparent px-4 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50";
const activeClass = "border-input bg-input/30 text-foreground shadow-sm";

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

// Même apparence, mais chaque option est un lien (filtres gardés dans l'URL).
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
    <nav aria-label={label} className={cn(listClass, className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Link
            key={option.value}
            href={href(option.value)}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={cn(itemClass, active && activeClass)}
          >
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
}
