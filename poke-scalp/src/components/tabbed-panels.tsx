"use client";

import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type Panel = { value: string; label: string; content: ReactNode };

// Onglets génériques (Scalp / Collection / Total, Achats / Ventes...).
export function TabbedPanels({ panels, defaultValue }: { panels: Panel[]; defaultValue?: string }) {
  return (
    <Tabs defaultValue={defaultValue ?? panels[0]?.value} className="gap-4">
      <TabsList className="w-full sm:w-fit">
        {panels.map((panel) => (
          <TabsTrigger key={panel.value} value={panel.value} className="px-4">
            {panel.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {panels.map((panel) => (
        <TabsContent key={panel.value} value={panel.value}>
          {panel.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
