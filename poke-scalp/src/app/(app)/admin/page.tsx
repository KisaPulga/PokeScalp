import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { ArticlesAutre } from "@/components/admin/articles-autre";
import { EtatPrix } from "@/components/admin/etat-prix";
import { adminService, estAdmin } from "@/server/services/admin.service";
import { coteService } from "@/server/services/cote.service";
import { requireUser } from "@/server/services/user.service";

// Relevé des prix lancé à la main : jusqu'à 5 minutes.
export const maxDuration = 300;

// Page réservée aux administrateurs : les autres tombent sur une page introuvable.
export default function AdminPage() {
  return (
    <>
      <PageHeader title="Admin" description="Prix du marché, et articles « Autre » créés par les joueurs." />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <AdminContent />
      </Suspense>
    </>
  );
}

async function AdminContent() {
  await connection();
  await requireUser();
  if (!(await estAdmin())) notFound();
  const [articles, prix] = await Promise.all([adminService.articlesAutre(), coteService.etat()]);
  return (
    <div className="flex flex-col gap-6">
      {prix && <EtatPrix etat={prix} />}
      <ArticlesAutre articles={articles} />
    </div>
  );
}
