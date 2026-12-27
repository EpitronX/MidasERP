// Service worker minimal : pas de cache hors-ligne (choix D2), uniquement
// support de l'installation PWA et des notifications push.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let donnees = { titre: "MIDAS ERP", corps: "Nouvelle notification", url: "/" };
  if (event.data) {
    try {
      donnees = { ...donnees, ...event.data.json() };
    } catch {
      donnees.corps = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(donnees.titre, {
      body: donnees.corps,
      icon: "/icons/icon-dark-192.png",
      badge: "/icons/icon-maskable-192.png",
      data: { url: donnees.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((liste) => {
      for (const client of liste) {
        if (client.url.includes(url) && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    }),
  );
});
