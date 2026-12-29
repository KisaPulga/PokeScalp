import { PencilIcon } from "lucide-react";
import { ArticlePhoto } from "@/components/article-photo";
import { Drapeau } from "@/components/drapeau";
import { Button } from "@/components/ui/button";
import type { Langue } from "@/lib/langue";
import type { Enums } from "@/types/database.types";
import { FluxBadge } from "./operation-badges";

// Rappel de l'article : dernière étape de l'ajout, et fiche courte de vente.
export function ArticleVendu({
  nom,
  details,
  flux,
  langue,
  photo,
  onModifier,
}: {
  nom: string;
  // Série, gradation : ce qui manque n'est pas affiché.
  details: (string | null | undefined)[];
  flux: Enums<"flux_operation">;
  langue: Langue;
  photo: string | null;
  onModifier: () => void;
}) {
  const sousTitre = details.filter(Boolean).join(" · ");
  return (
    <section aria-label="Article" className="flex gap-4 rounded-xl border border-border bg-card/50 p-4">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <FluxBadge flux={flux} />
        <h2 className="flex max-w-full items-center gap-2 text-lg leading-snug font-semibold">
          <span className="min-w-0 break-words">{nom}</span>
          {langue !== "fr" && <Drapeau langue={langue} />}
        </h2>
        {sousTitre && <p className="text-sm text-muted-foreground">{sousTitre}</p>}
        <Button type="button" variant="link" size="xs" className="mt-auto h-8 px-0 text-sm" onClick={onModifier}>
          <PencilIcon />
          Modifier l&apos;article
        </Button>
      </div>
      {photo && (
        <span className="relative h-28 w-20 shrink-0">
          <ArticlePhoto url={photo} alt={nom} />
        </span>
      )}
    </section>
  );
}
