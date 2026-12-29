"use client";

import { type CSSProperties, useState } from "react";
import { SegmentedControl } from "@/components/segmented";
import { NiveauLogo } from "@/components/ranks/rank-visuel";
import { Card } from "@/components/ui/card";
import { type PeriodeDuel, calculerDuel } from "@/lib/duel";
import { rankDe } from "@/lib/ranks";
import { cn } from "@/lib/utils";
import type { Duel, Joueur } from "@/schemas/ami.schema";

const PERIODES: { value: PeriodeDuel; label: string }[] = [
  { value: "mois", label: "Ce mois" },
  { value: "annee", label: "Cette année" },
  { value: "tout", label: "Depuis le début" },
];

export function DuelVue({ duel }: { duel: Duel }) {
  const [periode, setPeriode] = useState<PeriodeDuel>("annee");
  const { lignes, score } = calculerDuel(duel, periode);
  const ecart = score.moi - score.ami;

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl options={PERIODES} value={periode} onChange={setPeriode} label="Période" />
      <Card className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-2xl p-4 text-center ring-primary/50">
        <Personnage joueur={duel.moi} nom="Toi" />
        <div aria-live="polite">
          <p className="text-4xl font-bold tabular-nums" aria-label={`Toi ${score.moi}, ${duel.ami.pseudo} ${score.ami}`}>
            <span className={ecart >= 0 ? "text-primary" : "text-muted-foreground"}>{score.moi}</span>
            <span className="mx-1.5 text-2xl font-normal text-muted-foreground">-</span>
            <span className={ecart <= 0 ? "text-primary" : "text-muted-foreground"}>{score.ami}</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{ecart > 0 ? "Tu mènes" : ecart < 0 ? "Tu es derrière" : "Égalité"}</p>
        </div>
        <Personnage joueur={duel.ami} nom={duel.ami.pseudo} />
      </Card>
      <Card className="gap-0 divide-y divide-border rounded-2xl px-4 py-1">
        {lignes.map((l) => (
          <div key={l.nom} className="py-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-baseline gap-2">
              <Valeur {...l.moi} gagne={l.gagnant === "moi"} />
              <h2 className="text-center text-xs text-muted-foreground">
                {l.nom}
                {l.precision && <span className="block text-[0.6875rem]">{l.precision}</span>}
              </h2>
              <Valeur {...l.ami} gagne={l.gagnant === "ami"} className="text-right" />
            </div>
            <div aria-hidden className="mt-2 flex h-2 gap-1">
              <span
                className={cn("rounded-full transition-[width]", l.gagnant === "moi" ? "fond-or" : "bg-foreground/20")}
                style={{ width: `${l.part}%` }}
              />
              <span className={cn("flex-1 rounded-full", l.gagnant === "ami" ? "fond-or" : "bg-foreground/20")} />
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}

// Le niveau dépend du bénéfice depuis le début, pas de la période choisie.
function Personnage({ joueur, nom }: { joueur: Joueur; nom: string }) {
  const { actuel } = rankDe(joueur.periodes.tout.benefice);
  return (
    <div className="min-w-0">
      {/* Aura de la couleur du niveau, qui suit la forme du Pokémon ; aucune sans niveau. */}
      <div
        style={{ "--rank": actuel?.couleur } as CSSProperties}
        className={cn("mx-auto w-fit", actuel && "aura")}
      >
        <NiveauLogo rank={actuel} className="size-20 sm:size-24" />
      </div>
      <p className="mt-1 truncate font-semibold">{nom}</p>
      <p className="truncate text-xs text-muted-foreground">{actuel?.nom ?? "Non classé"}</p>
    </div>
  );
}

function Valeur({ texte, detail, gagne, className }: { texte: string; detail?: string; gagne: boolean; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className={cn("font-semibold whitespace-nowrap tabular-nums", gagne && "text-primary")}>{texte}</p>
      {detail && <p className="truncate text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}
