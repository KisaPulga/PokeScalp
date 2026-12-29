"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { InfoIcon } from "lucide-react";
import { toast } from "sonner";
import { LienPrepare } from "@/components/lien-prepare";
import { SimpleSelect } from "@/components/forms/select-field";
import { formatDate } from "@/lib/format";
import { type CalculBooster, type Ouverture, etapeBooster, texteCalcul } from "@/lib/prix-booster";
import { getOuverturesAction, lierOuvertureAction } from "@/server/actions/operation.action";

const AUCUN = "aucun";

// Carte « Ouverte d'un booster » : explique son prix calculé, ou demande ce qui manque pour le calculer (sa série, ou
// l'article ouvert dont elle vient quand sa série ne suffit pas).
export function ChoixOuverture({
  ids,
  idSerie,
  idOuverture,
  calcul,
  hrefModifier,
}: {
  // Achats concernés : la même carte peut avoir été tirée plusieurs fois.
  ids: string[];
  idSerie: string | null;
  idOuverture: string | null;
  calcul: CalculBooster | null;
  hrefModifier: string;
}) {
  const [ouvertures, setOuvertures] = useState<Ouverture[] | null>(null);
  const [choisie, choisirAffichee] = useOptimistic(idOuverture);
  const [enCours, lancer] = useTransition();

  useEffect(() => {
    let annule = false;
    getOuverturesAction()
      .then((r) => {
        if (!annule && r.ok) setOuvertures(r.data);
      })
      // Liste indisponible : la carte garde son prix, rien n'est demandé.
      .catch(() => {});
    return () => {
      annule = true;
    };
  }, []);

  const etape = ouvertures ? etapeBooster({ id_serie: idSerie, id_ouverture: idOuverture, calcul }, ouvertures) : null;

  const choisir = (valeur: string) => {
    const id = !valeur || valeur === AUCUN ? null : valeur;
    lancer(async () => {
      choisirAffichee(id);
      const r = await lierOuvertureAction({ ids, id_ouverture: id });
      if (!r.ok) toast.error(r.error);
    });
  };

  const explication = calcul && <p className="text-xs text-muted-foreground">{texteCalcul(calcul)} Prix indicatif.</p>;
  if (!ouvertures || etape === null || etape === "rien") return explication;

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3 text-sm">
      <p className="flex items-start gap-2 text-muted-foreground">
        <InfoIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          {etape === "serie" && (
            <>
              Sans extension, cette carte vaut 0 €.{" "}
              <LienPrepare href={hrefModifier} className="text-primary underline-offset-2 hover:underline">
                Choisir l&apos;extension
              </LienPrepare>
            </>
          )}
          {etape === "cartes" && "Pas assez de cartes pour un prix automatique : choisis l'article dont elle vient."}
          {etape === "choix" &&
            (ouvertures.length === 0
              ? "Aucun article ouvert : cette carte vaut 0 €."
              : idOuverture !== null && calcul === null
                ? "Article gratuit : la carte vaut 0 €."
                : idOuverture !== null
                  ? "Cette carte vient de :"
                  : "Rien d'ouvert dans cette extension. D'où vient cette carte ?")}
        </span>
      </p>
      {(etape === "choix" || etape === "cartes") && ouvertures.length > 0 && (
        <SimpleSelect
          id="ouverture"
          label="Article ouvert"
          options={[
            { value: AUCUN, label: "Aucun (0 €)" },
            ...ouvertures.map((o) => ({ value: o.id_operation, label: `${o.nom} · ${formatDate(o.date_operation)}` })),
          ]}
          value={choisie ?? AUCUN}
          onChange={choisir}
          disabled={enCours}
        />
      )}
      {explication}
    </div>
  );
}
