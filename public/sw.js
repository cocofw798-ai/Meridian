/*
 * Meridian service worker.
 * - Offline: pages of the app you opened recently stay readable without a
 *   connection; anything else shows /offline. Customer pages are never kept.
 * - Notifications: shows pushes from the server and opens the right page.
 */
const VERSION = "v2";
const PAGES = "meridian-pages";
const ASSETS = "meridian-assets-" + VERSION;
const APP_PAGES = /^\/(o\/|organizations|community|messages|markets)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(ASSETS).then((c) => c.addAll(["/offline", "/icon-192-v2.png"])).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("meridian-assets-") && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Built files never change once published: keep them.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(ASSETS).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode !== "navigate") return;
  const keep = APP_PAGES.test(url.pathname);
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (keep && res.ok && !res.redirected && res.type === "basic") {
          const copy = res.clone();
          kept.set(url.href, Date.now());
          caches.open(PAGES).then((c) => c.put(url.href, copy));
        }
        return res;
      })
      .catch(() =>
        (keep ? caches.open(PAGES).then((c) => c.match(url.href, { ignoreVary: true })) : Promise.resolve(undefined)).then(
          (hit) => hit || caches.match("/offline"),
        ),
      ),
  );
});

const MAX_PAGES = 60;
const kept = new Map();

function keepPage(href) {
  return fetch(href, { credentials: "same-origin" })
    .then((res) => {
      if (!res.ok || res.redirected || res.type !== "basic") return;
      return caches.open(PAGES).then((c) =>
        c.put(href, res).then(() =>
          c.keys().then((keys) => Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PAGES)).map((k) => c.delete(k)))),
        ),
      );
    })
    .catch(() => {});
}

self.addEventListener("message", (event) => {
  const data = event.data;
  // Signing out clears the pages kept on this device.
  if (data === "clear-pages") {
    kept.clear();
    event.waitUntil(caches.delete(PAGES));
    return;
  }
  // The app tells us which page is open, so it can be read offline later.
  if (data && data.type === "keep" && typeof data.url === "string") {
    const url = new URL(data.url, self.location.origin);
    if (url.origin !== self.location.origin || !APP_PAGES.test(url.pathname)) return;
    const last = kept.get(url.href) || 0;
    if (Date.now() - last < 10 * 60 * 1000) return;
    kept.set(url.href, Date.now());
    event.waitUntil(keepPage(url.href));
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title || "Meridian", {
      body: data.body || "",
      icon: "/icon-192-v2.png",
      badge: "/badge-mono-96.png",
      tag: data.tag,
      data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/organizations" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data && event.notification.data.url ? event.notification.data.url : "/organizations";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ("focus" in w) {
          return w.focus().then((f) => (f && "navigate" in f ? f.navigate(url) : null));
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
