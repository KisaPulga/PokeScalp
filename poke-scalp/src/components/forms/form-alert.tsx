import type { ReactNode } from "react";
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Message global d'un formulaire (erreur ou succès).
export function FormAlert({ variant = "error", children }: { variant?: "error" | "success"; children: ReactNode }) {
  const Icon = variant === "error" ? CircleAlertIcon : CircleCheckIcon;
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
        variant === "error" ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-success/30 bg-success/10 text-success"
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
