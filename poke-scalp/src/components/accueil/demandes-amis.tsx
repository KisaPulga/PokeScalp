import Link from "next/link";
import { UserPlusIcon } from "lucide-react";
import { Repondre } from "@/components/amis/boutons";
import { pluriel } from "@/lib/format";
import type { Utilisateur } from "@/schemas/ami.schema";

const MAXIMUM = 3;

// Accueil : demandes d'amis reçues, avec la réponse sur place.
export function DemandesAmis({ recues }: { recues: Utilisateur[] }) {
  const reste = recues.length - MAXIMUM;
  return (
    <section aria-label="Demandes d'amis" className="flex flex-col gap-3 rounded-2xl border border-primary/60 bg-primary/8 p-4 sm:p-5">
      {recues.slice(0, MAXIMUM).map((u) => (
        <div key={u.id_user} className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15">
            <UserPlusIcon aria-hidden className="size-5 text-primary" />
          </span>
          <p className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{u.pseudo}</span>
            <span className="block text-sm text-muted-foreground">veut t&apos;ajouter en ami</span>
          </p>
          <Repondre utilisateur={u} />
        </div>
      ))}
      <p className="text-xs text-muted-foreground">En acceptant, vous voyez les statistiques l&apos;un de l&apos;autre.</p>
      {reste > 0 && (
        <Link href="/amis" className="text-sm font-medium text-primary">
          Voir {pluriel(reste, "autre demande", "autres demandes")}
        </Link>
      )}
    </section>
  );
}
