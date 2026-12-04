import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/layout/logo";

type AuthCardProps = {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  // Sous la carte (ex. "Pas encore de compte ? Inscris-toi").
  footer?: ReactNode;
};

// Mise en page commune des écrans de connexion, inscription et mot de passe.
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 flex justify-center">
        <Logo href="/" />
      </div>
      <Card className="gap-6 px-6 py-6">
        <div className="space-y-1 text-center">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {children}
      </Card>
      {footer && <p className="mt-4 text-center text-sm text-muted-foreground">{footer}</p>}
    </div>
  );
}
