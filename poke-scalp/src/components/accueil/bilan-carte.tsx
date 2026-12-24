"use client";

import { useState } from "react";
import { JaugeNonVendu } from "@/components/dashboard/jauge-non-vendu";
import { SegmentedControl } from "@/components/segmented";
import { Card } from "@/components/ui/card";
import { type FluxAffiche, optionsFlux } from "@/lib/labels";
import { cn } from "@/lib/utils";

// Dashboard simplifié de l'accueil : le bénéfice total face au non-vendu du flux choisi, depuis le début.
export function BilanCarte({
  benefice,
  nonVendu,
  randomActif,
}: {
  benefice: number;
  nonVendu: Record<FluxAffiche, number>;
  randomActif: boolean;
}) {
  const [flux, setFlux] = useState<FluxAffiche>("tout");
  return (
    <Card
      className={cn(
        "gap-4 rounded-2xl border p-4 ring-0 sm:p-5",
        // Même effet que la carte du niveau, en vert et avec un halo très léger ; le vert est réservé aux gains, donc carte neutre sinon.
        benefice > 0 &&
          "border-success/30 bg-linear-to-br from-success/20 via-success/5 to-transparent shadow-[0_0_20px_-10px_--alpha(var(--success)/35%)]"
      )}
    >
      <SegmentedControl options={optionsFlux(randomActif, "Total")} value={flux} onChange={setFlux} label="Flux affiché" />
      <JaugeNonVendu
        nonVendu={nonVendu[flux]}
        benefice={benefice}
        labelBenefice={flux === "tout" ? "Bénéfice" : "Bénéfice total"}
        legende={`En vert : la part du non-vendu déjà couverte par le bénéfice${flux === "tout" ? "" : " (tous flux confondus)"}.`}
      />
    </Card>
  );
}
