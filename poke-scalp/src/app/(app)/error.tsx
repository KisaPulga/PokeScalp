"use client";

import { useEffect } from "react";
import { TriangleAlertIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

// Une page n'a pas pu être lue (base ou réseau indisponible) : le menu reste là, et on peut réessayer.
export default function Erreur({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <EmptyState
      icon={TriangleAlertIcon}
      title="Cette page n'a pas pu se charger"
      description="Vérifie ta connexion, puis réessaie."
      action={<Button onClick={() => retry()}>Réessayer</Button>}
    />
  );
}
