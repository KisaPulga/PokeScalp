"use client";

// Première étape d'un ajout : un gros bouton par type d'article (aussi montrés en exemple dans le guide).
export function ChoixType({
  types,
  choisi,
  onChoisir,
}: {
  types: { id_type_item: string; libelle: string }[];
  choisi: string;
  onChoisir: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3" role="group" aria-label="Type d'article">
      {types.map((t) => (
        <button
          key={t.id_type_item}
          type="button"
          aria-pressed={t.id_type_item === choisi}
          onClick={() => onChoisir(t.id_type_item)}
          className="flex h-20 items-center justify-center rounded-2xl border border-input bg-card font-medium transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary/12 aria-pressed:text-primary"
        >
          {t.libelle}
        </button>
      ))}
    </div>
  );
}
