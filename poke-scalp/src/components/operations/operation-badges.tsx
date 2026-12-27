import { Badge } from "@/components/ui/badge";
import { FLUX_LABEL, TYPE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Enums } from "@/types/database.types";

const FLUX_COULEUR: Record<Enums<"flux_operation">, string> = {
  scalp: "border-primary/40 text-primary",
  collection: "border-collection/40 text-collection",
  random: "border-random/40 text-random",
};

export function FluxBadge({ flux }: { flux: Enums<"flux_operation"> }) {
  return (
    <Badge variant="outline" className={FLUX_COULEUR[flux]}>
      {FLUX_LABEL[flux]}
    </Badge>
  );
}

export function TypeBadge({ type }: { type: Enums<"type_operation"> }) {
  return (
    <Badge className={cn(type === "vente" ? "bg-vente/15 text-vente" : "bg-loss/15 text-loss")}>
      {TYPE_LABEL[type]}
    </Badge>
  );
}

export function PendingBadge() {
  return (
    <Badge variant="outline" className="border-dashed text-muted-foreground">
      En attente
    </Badge>
  );
}
