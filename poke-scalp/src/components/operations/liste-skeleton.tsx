import { Skeleton } from "@/components/ui/skeleton";

export function ListeSkeleton({ lignes = 5, filtres = true }: { lignes?: number; filtres?: boolean }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Chargement">
      {filtres && <Skeleton className="mb-2 h-10 w-full rounded-lg" />}
      {Array.from({ length: lignes }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-xl" />
      ))}
    </div>
  );
}
