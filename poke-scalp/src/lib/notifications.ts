// Notifications de cet appareil (navigateur seulement). L'abonnement du navigateur fait foi : présent = activées ici.
import type { Appareil } from "@/schemas/notification.schema";

// a-installer : iPhone ou iPad dans Safari, où il faut d'abord ajouter l'app à l'écran d'accueil.
export type EtatNotifications = "impossible" | "a-installer" | "bloquees" | "coupees" | "activees";

const CLE_PLUS_TARD = "pokescalp:notifications-plus-tard";
const CLE_MESSAGE_VU = "pokescalp:message-vu";

function lire(stockage: "localStorage" | "sessionStorage", cle: string): boolean {
  try {
    return window[stockage].getItem(cle) !== null;
  } catch {
    return false;
  }
}
function noter(stockage: "localStorage" | "sessionStorage", cle: string) {
  try {
    window[stockage].setItem(cle, "1");
  } catch {}
}

// « Plus tard » : la fenêtre ne revient qu'à la prochaine connexion, l'interrupteur du profil reste.
export const noterPlusTard = () => noter("localStorage", CLE_PLUS_TARD);
export function oublierPlusTard() {
  try {
    localStorage.removeItem(CLE_PLUS_TARD);
  } catch {}
}
export const plusTard = () => lire("localStorage", CLE_PLUS_TARD);
// Un seul message par visite : pas de fenêtre des notifications juste après celle du nouveau logo.
export const noterMessageVu = () => noter("sessionStorage", CLE_MESSAGE_VU);
export const messageVu = () => lire("sessionStorage", CLE_MESSAGE_VU);

export async function abonnementActuel(): Promise<PushSubscription | null> {
  try {
    if (!("serviceWorker" in navigator)) return null;
    return (await (await navigator.serviceWorker.getRegistration("/"))?.pushManager?.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

export async function lireEtat(): Promise<EtatNotifications> {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    // Un iPad se présente comme un Mac, mais avec un écran tactile.
    const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const installee = window.matchMedia("(display-mode: standalone)").matches;
    return iphone && !installee ? "a-installer" : "impossible";
  }
  if (Notification.permission === "denied") return "bloquees";
  return Notification.permission === "granted" && (await abonnementActuel()) ? "activees" : "coupees";
}

export function versAppareil(abonnement: PushSubscription): Appareil {
  const { endpoint, keys } = abonnement.toJSON();
  return { endpoint: endpoint ?? "", p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" };
}

// À appeler après l'accord de la personne.
export async function abonner(clePublique: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: clePublique };
  try {
    return await pushManager.subscribe(options);
  } catch (e) {
    // Abonnement fait avec d'anciennes clés : on repart de zéro.
    const ancien = await pushManager.getSubscription();
    if (!ancien) throw e;
    await ancien.unsubscribe();
    return pushManager.subscribe(options);
  }
}
