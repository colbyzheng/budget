// Budget's service worker: the $500 phone alert (src/lib/push.ts) and an offline fallback screen.
// Pages stay network-first and are never cached: they hold financial data. Only the static /offline.html
// screen is stored, so a failed navigation in the Home Screen app lands somewhere with a Retry button.

const CACHE = "budget-offline-v1"; // bump the version whenever offline.html changes
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(OFFLINE, { cache: "reload" }))).then(() => self.skipWaiting()));
});

// Drop caches from older versions of this file, then take over open tabs so the fallback works right away.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Navigations only: try the network; if it fails (offline), show the stored screen. Everything else
// (API calls, server actions, assets) is left to the browser untouched.
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE).then((r) => r ?? Response.error())));
});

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
