
const CACHE_NAME = "sayko-offline-v2";
const APP_ROOT = new URL("./", self.location.href);
const INDEX_URL = new URL("index.html", APP_ROOT).href;
const ROOT_URL = APP_ROOT.href;
const APP_FILES = [
  ROOT_URL,
  INDEX_URL,
  new URL("manifest.json", APP_ROOT).href
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    for (const file of APP_FILES) {
      try {
        await cache.add(file);
      } catch (error) {
        console.log("Cache optional file skipped:", file);
      }
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith("sayko-offline-") &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {
          cache: "no-store"
        });

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);

          await cache.put(ROOT_URL, response.clone());
          await cache.put(INDEX_URL, response.clone());
        }

        return response;
      } catch (error) {
        const cache = await caches.open(CACHE_NAME);

        return (
          await cache.match(request) ||
          await cache.match(ROOT_URL) ||
          await cache.match(INDEX_URL) ||
          Response.error()
        );
      }
    })());

    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) return cached;

    const response = await fetch(request);

    if (response && response.ok) {
      await cache.put(request, response.clone());
    }

    return response;
  })());
});

self.addEventListener("message", event => {
  if (
    event.data === "SKIP_WAITING" ||
    event.data?.type === "SKIP_WAITING"
  ) {
    self.skipWaiting();
  }
});
