import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  // Titre d'une partie de la page (le titre principal est ailleurs) : même apparence.
  niveau?: "h1" | "h2";
};

export function PageHeader({ title, description, actions, niveau: Titre = "h1" }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <Titre className="text-2xl font-semibold tracking-tight lg:text-3xl">{title}</Titre>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
