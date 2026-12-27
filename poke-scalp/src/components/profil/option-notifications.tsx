"use client";

import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useNotifications } from "@/hooks/use-notifications";

const AIDES = {
  impossible: "Ce navigateur ne permet pas les notifications. Sur iPhone, il faut iOS 16.4 ou plus récent.",
  "a-installer": "Sur iPhone, ouvre d'abord PokeScalp depuis son icône sur l'écran d'accueil.",
  bloquees: "Elles sont bloquées : autorise PokeScalp dans les réglages de ton appareil.",
  coupees: "Sois prévenu quand un article atteint ton prix visé.",
  activees: "Tu es prévenu ici quand un article atteint ton prix visé.",
};

// Option du profil : notifications des prix visés, réglées appareil par appareil.
export function OptionNotifications() {
  const { etat, enCours, activer, couper } = useNotifications();
  const active = etat === "activees";

  return (
    <Card className="flex-row items-center justify-between gap-4 p-5">
      <div className="min-w-0">
        <h2 id="option-notifications" className="font-medium">
          Notifications
        </h2>
        <p id="option-notifications-aide" className="mt-1 text-sm text-muted-foreground">
          {AIDES[etat ?? "coupees"]}
        </p>
      </div>
      <Switch
        // Bascule tout de suite, sans attendre la réponse.
        checked={enCours ? !active : active}
        onCheckedChange={(nouveau) => (nouveau ? activer() : couper())}
        disabled={enCours || (etat !== "coupees" && !active)}
        aria-labelledby="option-notifications"
        aria-describedby="option-notifications-aide"
      />
    </Card>
  );
}
