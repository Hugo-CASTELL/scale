/*
 * Scale service worker: a safe shell, nothing more.
 * - Page navigations always go to the network. Only when the network fails is the static
 *   offline page shown. Pages, RSC payloads, Server Actions and API calls are never cached, so
 *   no user data is ever stored here and every page is as fresh as without a worker.
 * - Build assets under /_next/static (content-hashed, immutable) and the app icons are served
 *   cache-first.
 * Bump VERSION whenever this file's caching or public/offline.html changes.
 */
const VERSION = "v1";
const STATIC_CACHE = `scale-static-${VERSION}`;
const OFFLINE_CACHE = `scale-offline-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"];
/* Old deploys' assets are never requested again: keep the cache from growing without bound. */
const MAX_STATIC_ENTRIES = 150;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const current = [STATIC_CACHE, OFFLINE_CACHE];
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("scale-") && !current.includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL, { cacheName: OFFLINE_CACHE })));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request, event));
  }
  // Anything else: no respondWith, the browser fetches it as if there were no worker.
});

async function cacheFirst(request, event) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    event.waitUntil(
      caches.open(STATIC_CACHE).then(async (cache) => {
        await cache.put(request, copy);
        await trim(cache);
      }),
    );
  }
  return response;
}

/** Drops the oldest entries (keys come back in insertion order) beyond the limit. */
async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC_ENTRIES)).map((key) => cache.delete(key)));
}
