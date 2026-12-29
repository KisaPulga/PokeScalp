"use client";

import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useNotifications } from "@/hooks/use-notifications";

const AIDES = {
  impossible: "Navigateur non compatible. Sur iPhone : iOS 16.4 minimum.",
  "a-installer": "Sur iPhone, ouvre PokeScalp depuis l'écran d'accueil.",
  bloquees: "Bloquées : autorise PokeScalp dans les réglages de ton appareil.",
  coupees: "Prix visé atteint ou demande d'ami reçue.",
  activees: "Prix visé atteint ou demande d'ami reçue.",
};

// Option du profil : notifications (prix visés, demandes d'amis), réglées appareil par appareil.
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
