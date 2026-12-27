"use client";

import { useState, useTransition } from "react";
import { CopyIcon, KeyRoundIcon, Loader2Icon, RefreshCwIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { pluriel } from "@/lib/format";
import type { EtatCotes } from "@/schemas/cote.schema";
import { creerJetonCotesAction, releverPrixAction } from "@/server/actions/cote.action";

const dateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });

// Relevé des prix du marché : son état, son jeton (à copier dans Vercel) et un lancement à la main.
export function EtatPrix({ etat }: { etat: EtatCotes }) {
  const [jeton, setJeton] = useState<string | null>(null);
  const [creation, lancerCreation] = useTransition();
  const [releve, lancerReleve] = useTransition();

  const creer = () =>
    lancerCreation(async () => {
      const result = await creerJetonCotesAction();
      if (result.ok) setJeton(result.data);
      else toast.error(result.error);
    });
  const relever = () =>
    lancerReleve(async () => {
      try {
        const result = await releverPrixAction();
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        const { prix_fr, tendances, reste_a_chercher } = result.data;
        toast.success(
          `${pluriel(prix_fr, "prix français", "prix français")}, ${pluriel(tendances, "tendance")}` +
            (reste_a_chercher > 0 ? `. Encore ${pluriel(reste_a_chercher, "article")} à chercher.` : ".")
        );
      } catch {
        toast.error("Le relevé s'est arrêté avant la fin. Les prix déjà trouvés sont enregistrés.");
      }
    });

  return (
    <Card className="gap-4 p-4">
      <div>
        <h2 className="font-medium">Prix du marché</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {etat.dernier_releve
            ? `Dernier relevé le ${dateHeure.format(new Date(etat.dernier_releve))} : ${etat.avec_prix} articles avec un prix, sur ${etat.suivis} suivis.`
            : "Aucun relevé pour l'instant."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={relever} disabled={releve || !etat.jeton_cree_le}>
          {releve ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />}
          {releve ? "Relevé en cours (jusqu'à 4 min)" : "Relever les prix maintenant"}
        </Button>
        <Button variant="outline" onClick={creer} disabled={creation}>
          <KeyRoundIcon />
          {etat.jeton_cree_le ? "Remplacer le jeton" : "Créer le jeton"}
        </Button>
      </div>
      {jeton && (
        <div className="flex flex-col gap-2 rounded-lg border border-primary/40 p-3">
          <p className="text-sm">
            Copie ce jeton dans Vercel, sous le nom <strong>CRON_SECRET</strong>. Il ne sera plus affiché.
          </p>
          <div className="flex gap-2">
            <Input readOnly value={jeton} aria-label="Jeton" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 font-mono text-xs" />
            <Button
              variant="outline"
              onClick={() =>
                navigator.clipboard.writeText(jeton).then(
                  () => toast.success("Jeton copié"),
                  () => toast.error("Copie impossible : sélectionne le texte")
                )
              }
            >
              <CopyIcon />
              Copier
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
