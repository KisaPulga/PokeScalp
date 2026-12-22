"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { changerRandomAction } from "@/server/actions/user.action";

// Option du profil : catégorie Random (achat-revente d'objets sans rapport avec Pokémon).
// bloquee : il reste des opérations Random, l'option ne peut pas être désactivée (la base le vérifie aussi).
export function OptionRandom({ actif, bloquee }: { actif: boolean; bloquee: boolean }) {
  const [pending, startTransition] = useTransition();

  const changer = (nouveau: boolean) =>
    startTransition(async () => {
      const result = await changerRandomAction({ actif: nouveau });
      if (result.ok) toast.success(nouveau ? "Catégorie Random activée" : "Catégorie Random désactivée");
      else toast.error(result.error);
    });

  return (
    // Même halo que la carte du niveau, en violet et deux fois moins lumineux.
    <Card className="flex-row items-center justify-between gap-4 rounded-2xl border border-violet-400/25 bg-linear-to-br from-violet-400/12 via-violet-400/3 to-transparent p-5 shadow-[0_0_28px_-10px_--alpha(var(--color-violet-400)/50%)] ring-0">
      <div className="min-w-0">
        <h2 id="option-random" className="font-medium">
          Catégorie <span className="text-violet-300">Random</span>
        </h2>
        <p id="option-random-aide" className="mt-1 text-sm text-muted-foreground">
          {bloquee
            ? "Impossible à désactiver : tu as encore des achats ou des ventes Random dans ton historique."
            : "Pour acheter et revendre d'autres objets, sans rapport avec Pokémon."}
        </p>
      </div>
      <Switch
        // Bascule tout de suite, sans attendre la réponse.
        checked={pending ? !actif : actif}
        onCheckedChange={changer}
        disabled={bloquee || pending}
        aria-labelledby="option-random"
        aria-describedby="option-random-aide"
        className="data-checked:bg-violet-400"
      />
    </Card>
  );
}
