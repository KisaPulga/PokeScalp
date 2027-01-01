import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: string;
  // "gain" = vert, "loss" = rouge, "neutral" = couleur normale
  tone?: "gain" | "loss" | "neutral";
  hint?: string;
  // Lignes en plus sous le chiffre.
  detail?: ReactNode;
  // Rend la carte cliquable (ex. "Stock actuel" -> page Stock).
  href?: string;
};

export function StatCard({ label, value, tone = "neutral", hint, detail, href }: StatCardProps) {
  const contenu = (
    <>
      <p className="flex items-center justify-between gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
        {href && <ChevronRightIcon className="size-4 shrink-0" />}
      </p>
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
      {detail}
    </>
  );

  if (!href) return <Card className="gap-1 p-4">{contenu}</Card>;
  return (
    <Link href={href} className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <Card className="h-full gap-1 p-4 transition-colors group-hover:bg-muted/40 group-hover:ring-primary/40">{contenu}</Card>
    </Link>
  );
}
