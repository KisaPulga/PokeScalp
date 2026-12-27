import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { type EtatNotifications, abonnementActuel, abonner, lireEtat, versAppareil } from "@/lib/notifications";
import { activerNotificationsAction, clePubliqueAction, couperNotificationsAction } from "@/server/actions/notification.action";

const PANNE = "Impossible d'activer les notifications pour le moment, réessaie dans un instant.";

// État des notifications sur cet appareil (null : pas encore lu), et de quoi les activer ou les couper.
export function useNotifications() {
  const [etat, setEtat] = useState<EtatNotifications | null>(null);
  const [enCours, lancer] = useTransition();

  useEffect(() => {
    let actif = true;
    const relire = () => lireEtat().then((e) => actif && setEtat(e));
    relire();
    // Retour des réglages du téléphone : l'accord a pu changer.
    document.addEventListener("visibilitychange", relire);
    return () => {
      actif = false;
      document.removeEventListener("visibilitychange", relire);
    };
  }, []);

  const activer = (ensuite?: () => void) => {
    // Demandé tout de suite : l'iPhone refuse la question si elle n'arrive pas juste après le toucher.
    const accord = Notification.requestPermission();
    lancer(async () => {
      try {
        if ((await accord) !== "granted") {
          setEtat(await lireEtat());
          toast.error("Tu n'as pas autorisé les notifications.");
          ensuite?.();
          return;
        }
        const cle = await clePubliqueAction();
        if (!cle.ok) {
          toast.error(cle.error);
          return;
        }
        const abonnement = await abonner(cle.data);
        const result = await activerNotificationsAction({ appareil: versAppareil(abonnement), accueil: true });
        if (!result.ok) {
          await abonnement.unsubscribe();
          toast.error(result.error);
          return;
        }
        setEtat("activees");
        toast.success("Notifications activées");
        ensuite?.();
      } catch (e) {
        console.error(e);
        // Le serveur ne connaît peut-être pas cet appareil : pas d'abonnement à moitié fait.
        await (await abonnementActuel())?.unsubscribe().catch(() => {});
        setEtat(await lireEtat());
        toast.error(PANNE);
      }
    });
  };

  const couper = () =>
    lancer(async () => {
      try {
        const abonnement = await abonnementActuel();
        if (abonnement) {
          await couperNotificationsAction(abonnement.endpoint);
          await abonnement.unsubscribe();
        }
        setEtat("coupees");
        toast.success("Notifications coupées");
      } catch (e) {
        console.error(e);
        toast.error("Impossible de les couper pour le moment, réessaie dans un instant.");
      }
    });

  return { etat, enCours, activer, couper };
}
