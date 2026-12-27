import { Card } from "@/components/ui/card";
import { ChoixTheme } from "@/components/profil/choix-theme";

// Option du profil : couleur du fond de l'app.
export function OptionTheme() {
  return (
    <Card className="gap-4 p-5">
      <div>
        <h2 id="option-theme" className="font-medium">
          Couleur du fond
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Ton choix est gardé sur cet appareil.</p>
      </div>
      <ChoixTheme labelledBy="option-theme" />
    </Card>
  );
}
