import { Suspense, type ReactNode } from "react";
import { AdminNav } from "@/components/layout/admin-nav";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { BoutonPrixRapide } from "@/components/layout/bouton-prix-rapide";
import { MobileHeader } from "@/components/layout/mobile-header";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { PositionPage } from "@/components/layout/position-page";
import { RafraichirAuRetour } from "@/components/layout/rafraichir-au-retour";
import { SuiviParcours } from "@/components/layout/suivi-parcours";
import { Visite } from "@/components/visite/visite";

// Coquille de l'application connectée (l'accès est protégé par src/proxy.ts).
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader
          prixRapide={
            <Suspense fallback={null}>
              <BoutonPrixRapide />
            </Suspense>
          }
          adminLink={
            <Suspense fallback={null}>
              <AdminNav />
            </Suspense>
          }
        />
        {/* sur mobile, le bas laisse la place à la barre d'onglets (et à la barre d'accueil de l'iPhone) */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] bas:pt-4 bas:pb-[calc(1rem+env(safe-area-inset-bottom))] lg:px-8 lg:pt-8 lg:pb-8">
          {children}
        </main>
      </div>
      <MobileTabBar />
      <Suspense fallback={null}>
        <RafraichirAuRetour />
        <SuiviParcours />
        <PositionPage />
      </Suspense>
      <Suspense fallback={null}>
        <Visite />
      </Suspense>
    </div>
  );
}
