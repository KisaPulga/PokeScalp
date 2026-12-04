import { PackageIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TabbedPanels } from "@/components/tabbed-panels";

export default function StockPage() {
  const empty = <EmptyState icon={PackageIcon} title="Aucun article en stock" />;

  return (
    <>
      <PageHeader title="Stock" description="Articles encore en ta possession, par flux." />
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
