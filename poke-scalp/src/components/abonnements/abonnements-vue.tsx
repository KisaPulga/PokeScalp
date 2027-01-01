"use client";

import { useState } from "react";
import { ChevronRightIcon, PlusIcon, RepeatIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { type Abonnement, estTermine, nomsProposes, totalAbonnements } from "@/lib/abonnement";
import { formatDate, formatEuro } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AbonnementForm } from "./abonnement-form";

// Abonnements de l'utilisateur (ex. un Discord d'achats) : toucher une ligne l'ouvre pour la modifier.
export function AbonnementsVue({ abonnements, aujourdhui }: { abonnements: Abonnement[]; aujourdhui: string }) {
  const [ouvert, setOuvert] = useState(false);
  // null : nouvel abonnement. Gardé pendant la fermeture de la fenêtre.
  const [choisi, setChoisi] = useState<Abonnement | null>(null);
  const ouvrir = (a: Abonnement | null) => {
    setChoisi(a);
    setOuvert(true);
  };
  const enCours = abonnements.filter((a) => !estTermine(a, aujourdhui));
  const lignes = [...enCours, ...abonnements.filter((a) => estTermine(a, aujourdhui))];
  const bouton = (
    <Button size="lg" className="h-11 md:h-10" onClick={() => ouvrir(null)}>
      <PlusIcon />
      Ajouter
    </Button>
  );

  return (
    <div className="max-w-2xl">
      <PageHeader title="Abonnements" actions={lignes.length > 0 && bouton} />
      {lignes.length === 0 ? (
        <EmptyState
          icon={RepeatIcon}
          title="Aucun abonnement"
          description="Ajoute ce que tu paies chaque mois, par exemple un Discord. C'est privé."
          action={bouton}
        />
      ) : (
        <>
          <dl className="mb-4 grid grid-cols-2 gap-3">
            {[
              { label: "Par mois", valeur: enCours.reduce((s, a) => s + a.prix_mois, 0) },
              { label: "Déjà payé", valeur: totalAbonnements(abonnements, aujourdhui) },
            ].map(({ label, valeur }) => (
              <div key={label} className="rounded-xl bg-card p-4 ring-1 ring-border">
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{formatEuro(valeur)}</dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-xl bg-card ring-1 ring-border">
            {lignes.map((a) => {
              const termine = estTermine(a, aujourdhui);
              return (
                <li key={a.id_abonnement}>
                  <button
                    type="button"
                    onClick={() => ouvrir(a)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted/40 focus-visible:bg-muted/40"
                  >
                    <span className={cn("flex min-w-0 flex-1 flex-col gap-0.5", termine && "text-muted-foreground")}>
                      <span className="truncate font-medium">{a.nom}</span>
                      <span className="text-xs text-muted-foreground">
                        {termine
                          ? `Terminé le ${formatDate(a.date_fin!)}`
                          : a.date_fin
                            ? `Jusqu'au ${formatDate(a.date_fin)}`
                            : `Depuis le ${formatDate(a.date_debut)}`}
                      </span>
                    </span>
                    <span className={cn("shrink-0 text-right font-medium tabular-nums", termine && "text-muted-foreground")}>
                      {formatEuro(a.prix_mois)}
                      <span className="block text-xs font-normal text-muted-foreground">par mois</span>
                    </span>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{choisi ? "Modifier l'abonnement" : "Nouvel abonnement"}</DialogTitle>
          </DialogHeader>
          {/* Monté seulement à l'ouverture : le formulaire repart à chaque fois des bonnes valeurs. */}
          {ouvert && <AbonnementForm abonnement={choisi} noms={nomsProposes(abonnements)} aujourdhui={aujourdhui} onFini={() => setOuvert(false)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
