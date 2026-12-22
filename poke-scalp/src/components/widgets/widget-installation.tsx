"use client";

import { useState, useTransition } from "react";
import { CopyIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { creerJetonWidgetAction, supprimerJetonWidgetAction } from "@/server/actions/widget.action";

const SCRIPT = "/widget-iphone.js";

async function lireScript(): Promise<Blob> {
  const reponse = await fetch(SCRIPT);
  if (!reponse.ok) throw new Error(`Script du widget introuvable (${reponse.status})`);
  return new Blob([await reponse.text()], { type: "text/plain" });
}

async function copier(contenu: string | Promise<Blob>, message: string) {
  try {
    // Safari n'autorise la copie que pendant le clic : on lui donne la promesse, sans l'attendre avant.
    if (typeof contenu === "string") await navigator.clipboard.writeText(contenu);
    else await navigator.clipboard.write([new ClipboardItem({ "text/plain": contenu })]);
    toast.success(message);
  } catch {
    toast.error("Copie impossible. Réessaie.");
  }
}

// Installation du widget iPhone : script à coller dans l'app Scriptable, et jeton de lecture seule.
export function WidgetInstallation({ actif }: { actif: boolean }) {
  // Le jeton n'est affiché qu'à sa création : la base n'en garde que l'empreinte.
  const [jeton, setJeton] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const creer = () =>
    startTransition(async () => {
      const result = await creerJetonWidgetAction();
      if (result.ok) setJeton(result.data);
      else toast.error(result.error);
    });

  const desactiver = () =>
    startTransition(async () => {
      const result = await supprimerJetonWidgetAction();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setJeton(null);
      toast.success("Widget désactivé");
    });

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-muted-foreground">
        <li>Installe l&apos;app gratuite Scriptable depuis l&apos;App Store.</li>
        <li>Copie le script, puis colle-le dans un nouveau script Scriptable.</li>
        <li>Crée ton jeton, copie-le, puis lance le script : il te le demande une seule fois.</li>
        <li>
          Ajoute un widget Scriptable, choisis ce script, et écris <strong className="font-medium text-foreground">total</strong>, <strong className="font-medium text-foreground">scalp</strong>,{" "}
          <strong className="font-medium text-foreground">collection</strong> ou <strong className="font-medium text-foreground">random</strong> dans «&nbsp;Parameter&nbsp;».
        </li>
        <li>Pour passer d&apos;une vue à l&apos;autre en glissant, pose trois petits widgets l&apos;un sur l&apos;autre (pile).</li>
      </ol>

      {jeton && (
        <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <p className="text-muted-foreground">Copie ce jeton maintenant : il ne sera plus affiché.</p>
          <code className="text-xs break-all">{jeton}</code>
          <Button variant="outline" className="h-11 sm:w-fit md:h-9" onClick={() => copier(jeton, "Jeton copié")}>
            <CopyIcon />
            Copier le jeton
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button variant="outline" className="h-11 md:h-9" onClick={() => copier(lireScript(), "Script copié")}>
          <CopyIcon />
          Copier le script
        </Button>
        <Button className="h-11 md:h-9" onClick={creer} disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" />}
          {actif ? "Remplacer le jeton" : "Créer le jeton"}
        </Button>
        {actif && (
          <Button variant="destructive" className="col-span-2 h-11 md:h-9" onClick={desactiver} disabled={pending}>
            Désactiver
          </Button>
        )}
      </div>
      {actif && (
        <p className="text-xs text-muted-foreground">
          Un jeton est actif. Le remplacer ou le désactiver coupe l&apos;accès des widgets déjà installés.
        </p>
      )}
    </div>
  );
}
