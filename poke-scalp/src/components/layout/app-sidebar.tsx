import { Suspense } from "react";
import { AdminNav } from "./admin-nav";
import { Logo } from "./logo";
import { NavLinks, WidgetsNavLink } from "./nav-links";
import { NewOperationButton } from "./new-operation-button";
import { SignOutButton } from "./sign-out-button";

// Sidebar fixe, visible uniquement sur ordinateur (lg et plus).
export function AppSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-sidebar-border bg-sidebar p-4 lg:flex">
      <div className="px-2 pt-1">
        <Logo />
      </div>
      <NewOperationButton />
      <div className="flex flex-col gap-1">
        <NavLinks />
        <Suspense fallback={null}>
          <AdminNav />
        </Suspense>
      </div>
      <div className="mt-auto flex flex-col gap-1">
        <WidgetsNavLink />
        <SignOutButton />
      </div>
    </aside>
  );
}
