// Budget's service worker: only here for the $500 phone alert (src/lib/push.ts). No caching.

self.addEventListener("push", (event) => {
  const { title = "Budget", body = "" } = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(title, { body, icon: "/icon", badge: "/icon", tag: "spending" }));
});

// Tapping the alert focuses the open app if there is one, else opens Home.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((tabs) => {
      const tab = tabs.find((t) => new URL(t.url).origin === self.location.origin);
      // navigate() rejects for a tab the worker doesn't control yet (opened before it installed): then just focus it.
      return tab ? tab.navigate("/").catch(() => null).then((t) => (t ?? tab).focus()) : self.clients.openWindow("/");
    }),
  );
});
