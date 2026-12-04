import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: string;
  // "gain" = vert, "loss" = rouge, "neutral" = couleur normale
  tone?: "gain" | "loss" | "neutral";
  hint?: string;
};

export function StatCard({ label, value, tone = "neutral", hint }: StatCardProps) {
  return (
    <Card className="gap-1 p-4">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p
        className={cn(
          "text-2xl font-semibold tabular-nums",
          tone === "gain" && "text-success",
          tone === "loss" && "text-loss"
        )}
      >
        {value}
      </p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}
