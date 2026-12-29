import type { ReactNode } from "react";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SubmitButton({
  pending,
  variant = "default",
  children,
}: {
  pending: boolean;
  // or : bouton principal de l'ajout, un peu plus haut.
  variant?: "default" | "or";
  children: ReactNode;
}) {
  return (
    <Button type="submit" variant={variant} size="lg" className={cn("h-11 min-w-0 flex-1", variant === "or" ? "h-12" : "w-full flex-none")} disabled={pending}>
      {pending && <Loader2Icon className="animate-spin" />}
      {children}
    </Button>
  );
}
