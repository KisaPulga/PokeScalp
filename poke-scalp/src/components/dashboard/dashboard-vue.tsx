"use client";

import { type ReactNode, useMemo, useState } from "react";
import Link from "next/link";
import { ChartColumnIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { SegmentedControl } from "@/components/segmented";
import { Switch } from "@/components/ui/switch";
import { StatCard } from "@/components/stat-card";
import { PeriodeFiltre, paramsCourants } from "@/components/periode-filtre";
import { EvolutionCharts } from "@/components/dashboard/evolution-charts";
import { DepensesCard } from "@/components/dashboard/depenses-card";
import { StockCategories } from "@/components/dashboard/stock-categories";
import { type Abonnement, totalAbonnements } from "@/lib/abonnement";
import { arrondi } from "@/lib/fifo";
import { type LigneStats, calculerDashboard } from "@/lib/dashboard";
import { formatDate, formatEuro, formatEuroSigne, formatPourcent, pluriel } from "@/lib/format";
import { optionsFlux } from "@/lib/labels";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import { type Periode, type PeriodeChoisie, labelPeriode } from "@/lib/periode";
import type { Intervalle } from "@/lib/stats";
import { hrefAvec } from "@/lib/url";
import { dashboardFiltresSchema, type DashboardFiltres } from "@/schemas/dashboard.schema";

const DEFAUTS = { flux: "tout", periode: "annee" };

function descriptionPeriode(periode: Periode, choisie: PeriodeChoisie, inter: Intervalle): string {
  if (periode === "tout") return `Depuis le ${formatDate(inter.debut)}`;
  return labelPeriode(periode, choisie);
}

function tone(value: number | null) {
  return value === null || value === 0 ? "neutral" : value > 0 ? "gain" : "loss";
}

// Toutes les opérations (réduites aux chiffres) sont chargées une fois : changer de flux ou de période est instantané.
export function DashboardVue({
  lignes,
  abonnements,
  aujourdhui,
  filtresInitiaux,
  randomActif,
  collection,
}: {
  lignes: LigneStats[];
  abonnements: Abonnement[];
  aujourdhui: string;
  filtresInitiaux: DashboardFiltres;
  // Option du profil : onglet Random, et graphique du total avec ou sans Random.
  randomActif: boolean;
  // Courbe de la valeur de la collection, depuis le début (elle ne suit pas la période).
  collection: ReactNode;
}) {
  const [filtres, setFiltres] = useState(filtresInitiaux);
  const [avecRandom, setAvecRandom] = useState(true);
  const d = useMemo(() => calculerDashboard(lignes, filtres, aujourdhui), [lignes, filtres, aujourdhui]);

  if (d.vide && filtres.flux === "tout") {
    return (
      <EmptyState
        icon={ChartColumnIcon}
        title="Pas encore de statistiques"
        description="Ajoute un achat ou une vente pour commencer."
        action={
          <Link href={NEW_OPERATION_HREF} className={buttonVariants()}>
            Ajouter une opération
          </Link>
        }
      />
    );
  }

  const changer = (changes: Record<string, string | null>) => {
    const courant = { flux: filtres.flux, periode: filtres.periode, ...paramsCourants(filtres.periode, d.choisie) };
    const adresse = hrefAvec("/dashboard", courant, changes, DEFAUTS);
    // Garde les filtres dans l'adresse (retour arrière, rechargement) sans recharger la page.
    window.history.replaceState(null, "", adresse);
    setFiltres(dashboardFiltresSchema.parse(Object.fromEntries(new URLSearchParams(adresse.split("?")[1]))));
  };

  const t = d.totaux;
  // Sous le bénéfice du total seulement : un abonnement sert à tous les flux. Le bénéfice lui-même ne change pas.
  const abonnes =
    filtres.flux === "tout"
      ? totalAbonnements(abonnements, aujourdhui, filtres.periode === "tout" ? "" : d.intervalle.debut, d.intervalle.fin)
      : 0;
  return (
    <div className="flex flex-col gap-4">
      {/* Grand écran : tous les filtres sur une ligne, dès qu'elle peut contenir aussi les trois listes de « Semaine ». */}
      <div className="flex flex-col gap-2 min-[1400px]:flex-row min-[1400px]:flex-wrap min-[1400px]:items-center min-[1400px]:gap-x-4">
        <SegmentedControl label="Flux" options={optionsFlux(randomActif, "Total")} value={filtres.flux} onChange={(flux) => changer({ flux })} />
        <PeriodeFiltre periode={filtres.periode} selects={d.selects} onChange={changer} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <DepensesCard depenses={t.depenses} nbAchats={t.nbAchats} repartition={t.repartition} benefice={d.beneficeTousFlux} beneficeTousFlux={filtres.flux !== "tout"} />
        <StatCard
          label="Ventes"
          value={formatEuro(t.ventes)}
          hint={
            t.ventesSansAchat > 0
              ? `${pluriel(t.nbVentes, "vente")} · dont ${formatEuro(t.ventesSansAchat)} sans achat lié`
              : pluriel(t.nbVentes, "vente")
          }
        />
        <StatCard
          label="Bénéfice"
          value={formatEuroSigne(t.benefice)}
          tone={tone(t.benefice)}
          hint={t.ventesSansAchat > 0 ? "Ventes sans achat lié comptées en entier" : undefined}
          detail={
            abonnes > 0 && (
              <p className="text-xs text-muted-foreground tabular-nums">
                Abonnements : {formatEuroSigne(-abonnes)}
                <br />
                Reste : <span className="font-medium text-foreground">{formatEuroSigne(arrondi(t.benefice - abonnes))}</span>
              </p>
            )
          }
        />
        <StatCard
          label="Stock actuel"
          value={formatEuro(d.stock.valeur)}
          hint={pluriel(d.stock.quantite, "article")}
          href={hrefAvec("/stock", {}, { flux: filtres.flux }, { flux: "tout" })}
        />
        {/* Un objet Random ne s'ouvre pas. */}
        {filtres.flux !== "random" && (
          <StatCard
            label="Ouvert"
            value={formatEuro(t.ouvert)}
            hint={pluriel(t.nbOuverts, "article")}
            // Même chose que « Stock actuel » : le stock, avec la liste des articles ouverts déjà affichée.
            href={hrefAvec("/stock", {}, { flux: filtres.flux, ouverts: "1" }, { flux: "tout" })}
          />
        )}
        <StatCard
          label="ROI ventes"
          value={t.roiVentes === null ? "—" : formatPourcent(t.roiVentes)}
          tone={tone(t.roiVentes)}
          hint={`Sur ${formatEuro(t.coutLie)} d'articles vendus`}
        />
        <StatCard
          label="ROI global"
          value={t.roiAchats === null ? "—" : formatPourcent(t.roiAchats)}
          tone={tone(t.roiAchats)}
          hint="Sur toutes les dépenses"
        />
      </div>

      <EvolutionCharts
        points={avecRandom ? d.points : d.pointsSansRandom}
        description={descriptionPeriode(filtres.periode, d.choisie, d.intervalle)}
        // Seulement le graphique : les chiffres du total comptent toujours Random.
        option={
          randomActif && filtres.flux === "tout" ? (
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
              <Switch checked={avecRandom} onCheckedChange={setAvecRandom} className="data-checked:bg-random" />
              {avecRandom ? "Avec Random" : "Sans Random"}
            </label>
          ) : null
        }
      />
      {(filtres.flux === "tout" || filtres.flux === "collection") && collection}
      <StockCategories categories={d.stock.categories} />
    </div>
  );
}
