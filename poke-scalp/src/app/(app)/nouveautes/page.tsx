import { PageHeader } from "@/components/layout/page-header";
import { formatDateLongue } from "@/lib/format";
import { NOUVEAUTES } from "@/lib/nouveautes";
import { cn } from "@/lib/utils";

export default function NouveautesPage() {
  return (
    <div className="max-w-2xl">
      <PageHeader title="Nouveautés" description="Ce qui a changé dans l'app, version par version." />
      <div className="flex flex-col gap-6">
        {NOUVEAUTES.map(({ date, versions }) => (
          <section key={date}>
            <h2 className="mb-2 font-semibold">
              <time dateTime={date}>{formatDateLongue(date)}</time>
            </h2>
            <ul className="flex flex-col divide-y divide-border rounded-xl bg-card px-4 ring-1 ring-border">
              {versions.map(([numero, texte]) => (
                <li key={numero} className="flex gap-3 py-2.5 text-sm">
                  {/* En doré : les nouvelles fonctions (numéro en .0). En gris : les petits changements. */}
                  <span className={cn("w-14 shrink-0 font-medium tabular-nums", numero.endsWith(".0") ? "text-primary" : "text-muted-foreground")}>
                    V{numero}
                  </span>
                  <span className="min-w-0 flex-1">{texte}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
