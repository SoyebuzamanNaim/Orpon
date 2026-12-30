/* Orpon caches only these public, identity-free assets. No runtime data cache. */
const CACHE = "orpon-public-v1";
const PUBLIC_ASSETS = [
  "/offline.html",
  "/icons/orpon-192.png",
  "/icons/orpon-512.png",
  "/icons/orpon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      for (const path of PUBLIC_ASSETS) {
        const response = await fetch(path, {
          cache: "reload",
          credentials: "omit",
        });
        if (!response.ok) throw new Error("Public offline shell unavailable");
        await cache.put(path, response);
      }
    }),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("orpon-public-") && key !== CACHE)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE_UPDATE") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    request.headers.has("RSC") ||
    request.headers.has("Next-Router-Prefetch")
  )
    return;
  if (PUBLIC_ASSETS.includes(url.pathname) && !url.search) {
    event.respondWith(
      caches
        .open(CACHE)
        .then(
          async (cache) => (await cache.match(url.pathname)) ?? fetch(request),
        ),
    );
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const fallback = await (
          await caches.open(CACHE)
        ).match("/offline.html");
        return (
          fallback ??
          new Response(
            "Reconnect to continue. No changes have been submitted.",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain",
                "Cache-Control": "no-store",
              },
            },
          )
        );
      }),
    );
  }
});
