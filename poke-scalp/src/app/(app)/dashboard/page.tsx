import { Suspense } from "react";
import Link from "next/link";
import { ChartColumnIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SegmentedLinks } from "@/components/segmented";
import { StatCard } from "@/components/stat-card";
import { AnneeSelect } from "@/components/dashboard/annee-select";
import { EvolutionCharts } from "@/components/dashboard/evolution-charts";
import { DepensesCard } from "@/components/dashboard/depenses-card";
import { StockCategories } from "@/components/dashboard/stock-categories";
import { formatDate, formatEuro, formatEuroSigne, formatPourcent, pluriel } from "@/lib/format";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import type { Intervalle, Periode } from "@/lib/stats";
import { hrefAvec } from "@/lib/url";
import { dashboardFiltresSchema, type DashboardFiltres } from "@/schemas/dashboard.schema";
import { dashboardService } from "@/server/services/dashboard.service";
import { requireUser } from "@/server/services/user.service";

const FLUX_OPTIONS = [
  { value: "tout", label: "Total" },
  { value: "scalp", label: "Scalp" },
  { value: "collection", label: "Collection" },
] as const;

const PERIODE_OPTIONS = [
  { value: "semaine", label: "Semaine" },
  { value: "mois", label: "Mois" },
  { value: "annee", label: "Année" },
  { value: "tout", label: "Tout" },
] as const satisfies readonly { value: Periode; label: string }[];

const DEFAUTS = { flux: "tout", periode: "annee" };

function descriptionPeriode(periode: Periode, annee: number, inter: Intervalle): string {
  switch (periode) {
    case "semaine":
      return "7 derniers jours, par jour";
    case "mois":
      return "30 derniers jours, par jour";
    case "annee":
      return `Année ${annee}, par mois`;
    case "tout":
      return `Depuis le ${formatDate(inter.debut)}, par ${inter.granularite === "annee" ? "année" : "mois"}`;
  }
}

function tone(value: number | null) {
  return value === null || value === 0 ? "neutral" : value > 0 ? "gain" : "loss";
}

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <>
      <PageHeader title="Dashboard" description="Tes dépenses, ventes et bénéfices par flux et par période." />
      <Suspense fallback={<DashboardSkeleton />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Chargement">
      <Skeleton className="h-9 w-full rounded-lg sm:w-96" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

function Filtres({ filtres, annee, annees }: { filtres: DashboardFiltres; annee: number; annees: number[] }) {
  const courant = { flux: filtres.flux, periode: filtres.periode, annee: filtres.periode === "annee" ? annee : undefined };
  const href = (changes: Record<string, string | number | null>) => hrefAvec("/dashboard", courant, changes, DEFAUTS);

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <SegmentedLinks label="Flux" options={FLUX_OPTIONS} value={filtres.flux} href={(flux) => href({ flux })} />
      <SegmentedLinks
        label="Période"
        options={PERIODE_OPTIONS}
        value={filtres.periode}
        href={(periode) => href({ periode, annee: null })}
      />
      {filtres.periode === "annee" && (
        <AnneeSelect annee={annee} liens={annees.map((a) => ({ annee: a, href: href({ annee: a }) }))} />
      )}
    </div>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  await requireUser();
  const filtres = dashboardFiltresSchema.parse(await searchParams);
  const d = await dashboardService.get(filtres);

  if (d.vide && filtres.flux === "tout") {
    return (
      <EmptyState
        icon={ChartColumnIcon}
        title="Pas encore de statistiques"
        description="Enregistre tes achats et tes ventes : le dashboard se remplira automatiquement."
        action={
          <Link href={NEW_OPERATION_HREF} className={buttonVariants()}>
            Ajouter une opération
          </Link>
        }
      />
    );
  }

  const t = d.totaux;
  return (
    <div className="flex flex-col gap-4">
      <Filtres filtres={filtres} annee={d.annee} annees={d.annees} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <DepensesCard depenses={t.depenses} nbAchats={t.nbAchats} repartition={t.repartition} recupere={t.ventesSansAchat} />
        <StatCard
          label="Ventes"
          value={formatEuro(t.ventes)}
          hint={
            t.ventesSansAchat > 0
              ? `${pluriel(t.nbVentes, "vente")} · dont ${formatEuro(t.ventesSansAchat)} sans achat associé`
              : pluriel(t.nbVentes, "vente")
          }
        />
        <StatCard label="Bénéfice" value={formatEuroSigne(t.benefice)} tone={tone(t.benefice)} hint={t.ventesSansAchat > 0 ? "Ventes sans achat associé comptées en bénéfice pur" : "Ventes moins coût d'achat lié"} />
        <StatCard
          label="Stock actuel"
          value={formatEuro(d.stock.valeur)}
          hint={`${pluriel(d.stock.quantite, "article")}, au prix d'achat`}
          href={hrefAvec("/stock", {}, { flux: filtres.flux }, { flux: "tout" })}
        />
        <StatCard
          label="Ouvert"
          value={formatEuro(t.ouvert)}
          hint={
            t.ventesSansAchat > 0
              ? `${pluriel(t.nbOuverts, "article ouvert", "articles ouverts")} · ${formatEuro(t.ventesSansAchat)} récupérés en revente`
              : `${pluriel(t.nbOuverts, "article ouvert", "articles ouverts")} · hors stock`
          }
        />
        <StatCard
          label="ROI ventes"
          value={t.roiVentes === null ? "—" : formatPourcent(t.roiVentes)}
          tone={tone(t.roiVentes)}
          hint={`Sur ${formatEuro(t.coutLie)} de coût d'achat vendu`}
        />
        <StatCard
          label="ROI global"
          value={t.roiAchats === null ? "—" : formatPourcent(t.roiAchats)}
          tone={tone(t.roiAchats)}
          hint="Sur toutes les dépenses de la période"
        />
      </div>

      <EvolutionCharts points={d.points} description={descriptionPeriode(filtres.periode, d.annee, d.intervalle)} />
      <StockCategories categories={d.stock.categories} />
    </div>
  );
}
