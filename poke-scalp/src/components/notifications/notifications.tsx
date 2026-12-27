"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2Icon, RocketIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useNotifications } from "@/hooks/use-notifications";
import { abonnementActuel, messageVu, noterPlusTard, plusTard, versAppareil } from "@/lib/notifications";
import { activerNotificationsAction } from "@/server/actions/notification.action";

// Appareil déjà activé : redonné au serveur à l'ouverture de l'app (reconnexion, adresse changée par le navigateur).
// Sinon, propose une fois d'activer les notifications, si un article a un prix visé.
export function Notifications({ proposer }: { proposer: boolean }) {
  const pathname = usePathname();
  const { etat, enCours, activer } = useNotifications();
  const [fermee, setFermee] = useState(false);

  useEffect(() => {
    if (dejaAccordees()) {
      abonnementActuel()
        .then((a) => a && activerNotificationsAction({ appareil: versAppareil(a), accueil: false }))
        .catch(() => {});
    }
  }, []);

  const installer = etat === "a-installer";
  if (!proposer || fermee || (etat !== "coupees" && !installer) || (pathname !== "/main" && pathname !== "/stock")) return null;
  if (plusTard() || messageVu()) return null;

  const fermer = () => {
    noterPlusTard();
    setFermee(true);
  };

  return (
    <AlertDialog open>
      <AlertDialogContent voile="bg-black/75 supports-backdrop-filter:backdrop-blur-none">
        <span className="mx-auto mt-2 flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <RocketIcon aria-hidden className="size-7" />
        </span>
        <AlertDialogHeader>
          <AlertDialogTitle>Sois prévenu quand ton prix est atteint</AlertDialogTitle>
          <AlertDialogDescription>
            {installer
              ? "Sur iPhone, ajoute d'abord PokeScalp à ton écran d'accueil : touche Partager, puis « Sur l'écran d'accueil ». Ouvre ensuite l'app avec cette icône."
              : "Tu reçois une notification le matin, même quand l'app est fermée. Une seule par article."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {installer ? (
            <AlertDialogAction onClick={fermer}>J&apos;ai compris</AlertDialogAction>
          ) : (
            <>
              <AlertDialogCancel disabled={enCours} onClick={fermer}>
                Plus tard
              </AlertDialogCancel>
              <AlertDialogAction disabled={enCours} onClick={() => activer(fermer)}>
                {enCours && <Loader2Icon className="animate-spin" />}
                Activer
              </AlertDialogAction>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const dejaAccordees = () => "Notification" in window && Notification.permission === "granted";
