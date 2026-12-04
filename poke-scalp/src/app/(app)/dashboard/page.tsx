import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/stat-card";
import { TabbedPanels } from "@/components/tabbed-panels";

// Les valeurs réelles arriveront en phase 5 ; en attendant, aucune donnée inventée.
const STATS = ["Total acheté", "Total vendu", "Stock restant", "Bénéfice", "ROI ventes", "ROI global"];

function StatsGrid() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {STATS.map((label) => (
        <StatCard key={label} label={label} value="—" />
      ))}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Tes performances par flux." />
      <TabbedPanels
        panels={[
          { value: "scalp", label: "Scalp", content: <StatsGrid /> },
          { value: "collection", label: "Collection", content: <StatsGrid /> },
          { value: "total", label: "Total", content: <StatsGrid /> },
        ]}
      />
    </>
  );
}
