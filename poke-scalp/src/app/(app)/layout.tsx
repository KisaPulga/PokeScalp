import type { ReactNode } from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { MobileHeader } from "@/components/layout/mobile-header";
import { FloatingAddButton } from "@/components/layout/floating-add-button";

// Coquille de l'application connectée (l'accès est protégé par src/proxy.ts).
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        {/* pb-24 : laisse la place au bouton flottant sur mobile */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 lg:px-8 lg:pt-8 lg:pb-8">{children}</main>
      </div>
      <FloatingAddButton />
    </div>
  );
}
