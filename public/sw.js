const CACHE_PREFIX = "wachtwijs-offline-";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname === "/version.json" ||
    url.pathname.startsWith("/api/") ||
    url.searchParams.has("t") ||
    req.cache === "no-store"
  ) {
    return;
  }

  event.respondWith(
    (async () => {
      const keys = await caches.keys();
      const offlineKey = keys.find((k) => k.startsWith(CACHE_PREFIX));
      if (offlineKey) {
        const cache = await caches.open(offlineKey);
        const cached =
          (await cache.match(url.pathname)) ||
          (url.pathname === "/" ? await cache.match("/index.html") : null);
        if (cached) return cached;
      }
      return fetch(req);
    })()
  );
});
