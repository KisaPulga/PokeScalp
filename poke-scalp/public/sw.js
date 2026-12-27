// Reçoit les notifications de PokeScalp, même quand l'app est fermée. Ne garde aucune page en mémoire.
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {}
  // Toujours afficher quelque chose : Safari coupe les notifications d'un site qui en reçoit sans les montrer.
  event.waitUntil(
    self.registration.showNotification(message.titre || "PokeScalp", {
      body: message.texte || "",
      icon: "/icons/icon-192.png",
      data: { url: message.url || "/main" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const cible = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(
    (async () => {
      const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const fenetre of fenetres) {
        try {
          await fenetre.focus();
          await fenetre.navigate(cible);
          return;
        } catch {}
      }
      await self.clients.openWindow(cible);
    })()
  );
});
