import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { ArticlesAutre } from "@/components/admin/articles-autre";
import { adminService, estAdmin } from "@/server/services/admin.service";
import { requireUser } from "@/server/services/user.service";

// Page réservée aux administrateurs : les autres tombent sur une page introuvable.
export default function AdminPage() {
  return (
    <>
      <PageHeader title="Admin" description="Articles « Autre » créés par les joueurs." />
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
  const articles = await adminService.articlesAutre();
  return <ArticlesAutre articles={articles} />;
}
