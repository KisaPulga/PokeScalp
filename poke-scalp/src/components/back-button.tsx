"use client";

import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { revenir } from "@/lib/parcours";
import { cn } from "@/lib/utils";

// Revient à la page d'où l'on vient (accueil, stock, extension...) ; `fallback` si la page a été ouverte directement.
export function BackButton({
  fallback,
  variant = "ghost",
  size = "sm",
  className = "-ml-2 text-muted-foreground",
}: { fallback: string } & Pick<ComponentProps<typeof Button>, "variant" | "size"> & { className?: string }) {
  const router = useRouter();
  return (
    <Button type="button" variant={variant} size={size} className={cn("w-fit", className)} onClick={() => revenir(router, fallback)}>
      <ArrowLeftIcon />
      Retour
    </Button>
  );
}
