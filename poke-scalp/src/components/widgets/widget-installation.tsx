"use client";

import { useState, useTransition, type ReactNode } from "react";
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

// Installation du widget : script à coller dans l'app Scriptable, et jeton de lecture seule.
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
    <ol className="flex flex-col gap-6 text-sm">
      <Etape numero={1} titre="Installe Scriptable">
        <p>C&apos;est une app gratuite de l&apos;App Store, qui affiche le widget sur ton iPhone.</p>
      </Etape>

      <Etape numero={2} titre="Copie le script">
        <p>Dans Scriptable, appuie sur « + », colle le script et nomme-le PokeScalp.</p>
        <Button variant="outline" className={BOUTON} onClick={() => copier(lireScript(), "Script copié")}>
          <CopyIcon />
          Copier le script
        </Button>
      </Etape>

      <Etape numero={3} titre="Crée ton jeton">
        <p>
          C&apos;est une clé qui permet au widget de lire tes totaux, et rien d&apos;autre. Lance le script dans
          Scriptable : il te demande le jeton une seule fois. Ne le partage pas.
        </p>
        {jeton && (
          <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
            <p>Copie ce jeton maintenant : il ne sera plus affiché.</p>
            <code className="text-xs break-all text-foreground">{jeton}</code>
            <Button variant="outline" className={BOUTON} onClick={() => copier(jeton, "Jeton copié")}>
              <CopyIcon />
              Copier le jeton
            </Button>
          </div>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className={BOUTON} onClick={creer} disabled={pending}>
            {pending && <Loader2Icon className="animate-spin" />}
            {actif ? "Remplacer le jeton" : "Créer le jeton"}
          </Button>
          {actif && (
            <Button variant="destructive" className={BOUTON} onClick={desactiver} disabled={pending}>
              Désactiver
            </Button>
          )}
        </div>
        {actif && (
          <p className="text-xs">
            Un jeton est actif. Le remplacer ou le désactiver coupe l&apos;accès des widgets déjà installés.
          </p>
        )}
      </Etape>

      <Etape numero={4} titre="Ajoute le widget">
        <p>
          Sur l&apos;écran d&apos;accueil, ajoute un widget Scriptable. Appuie longtemps dessus, puis sur « Modifier le
          widget » : choisis le script PokeScalp, et écris la vue voulue dans « Parameter ».
        </p>
        <p>
          <Vue>total</Vue>, <Vue>scalp</Vue> ou <Vue>collection</Vue>
        </p>
        <p>
          Pour passer d&apos;une vue à l&apos;autre avec le doigt, règle un widget par vue, puis pose-les l&apos;un sur
          l&apos;autre. Le grand widget montre les trois d&apos;un coup.
        </p>
      </Etape>
    </ol>
  );
}

const BOUTON = "h-11 sm:w-fit md:h-9";

function Etape({ numero, titre, children }: { numero: number; titre: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
      >
        {numero}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 text-muted-foreground">
        <h3 className="leading-6 font-medium text-foreground">{titre}</h3>
        {children}
      </div>
    </li>
  );
}

function Vue({ children }: { children: ReactNode }) {
  return <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{children}</code>;
}
