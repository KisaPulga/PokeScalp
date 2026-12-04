import { Card } from "@/components/ui/card";
import { formatEuro, pluriel } from "@/lib/format";
import type { StockCategorie } from "@/lib/stats";

// Valeur actuelle du stock par type d'article (barres horizontales, une seule série).
export function StockCategories({ categories }: { categories: StockCategorie[] }) {
  const max = Math.max(...categories.map((c) => c.valeur), 0);

  return (
    <Card className="gap-3 p-4">
      <div>
        <h2 className="font-medium">Stock par catégorie</h2>
        <p className="text-xs text-muted-foreground">Valeur actuelle au prix d&apos;achat</p>
      </div>
      {categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun article en stock.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {categories.map((c) => (
            <li key={c.categorie} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span>
                  {c.categorie} <span className="text-xs text-muted-foreground">· {pluriel(c.quantite, "article")}</span>
                </span>
                <span className="font-medium tabular-nums">{formatEuro(c.valeur)}</span>
              </div>
              <div className="h-2 rounded-full bg-muted">
                <div
                  className="h-2 rounded-full"
                  style={{ width: `${max > 0 ? Math.max(2, (c.valeur / max) * 100) : 0}%`, background: "var(--chart-depenses)" }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
