"use client";

import { useState } from "react";
import { JaugeNonVendu } from "@/components/dashboard/jauge-non-vendu";
import { SegmentedControl } from "@/components/segmented";
import { Card } from "@/components/ui/card";
import { FLUX_OPTIONS, type FluxAffiche } from "@/lib/labels";

// Dashboard simplifié de l'accueil : le bénéfice total face au non-vendu du flux choisi, depuis le début.
export function BilanCarte({ benefice, nonVendu }: { benefice: number; nonVendu: Record<FluxAffiche, number> }) {
  const [flux, setFlux] = useState<FluxAffiche>("tout");
  return (
    <Card className="gap-4 p-4 sm:p-5">
      <SegmentedControl options={FLUX_OPTIONS} value={flux} onChange={setFlux} label="Flux affiché" />
      <JaugeNonVendu
        nonVendu={nonVendu[flux]}
        benefice={benefice}
        labelBenefice={flux === "tout" ? "Bénéfice" : "Bénéfice total"}
        legende={`En vert : la part du non-vendu déjà couverte par le bénéfice${flux === "tout" ? "" : " (tous flux confondus)"}.`}
      />
    </Card>
  );
}
