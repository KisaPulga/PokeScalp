import { HistoryIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TabbedPanels } from "@/components/tabbed-panels";

export default function HistoriquePage() {
  const empty = <EmptyState icon={HistoryIcon} title="Aucune opération enregistrée" />;

  return (
    <>
      <PageHeader title="Historique" description="Tous tes achats et ventes." />
      <TabbedPanels
        panels={[
          { value: "scalp", label: "Scalp", content: empty },
          { value: "collection", label: "Collection", content: empty },
          { value: "tout", label: "Tout", content: empty },
        ]}
        defaultValue="tout"
      />
    </>
  );
}
