import { PackageOpenIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Prix calculé d'une carte tirée d'un booster : pastille en pointillés, pour ne pas le prendre pour un prix payé.
export function PrixTire({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      data-slot="prix-tire"
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full border border-dashed border-muted-foreground px-2 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums",
        className
      )}
    >
      <PackageOpenIcon aria-hidden className="size-3.5 shrink-0" />
      <span className="sr-only">Tirée d&apos;un booster, prix calculé : </span>
      {children}
    </span>
  );
}
