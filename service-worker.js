/* ============================================================
   SERVICE WORKER — Our Training Tracker
   Caches all app files so the app works offline after the
   first load. Uses a "cache-first" strategy: serve from
   cache when available, fall back to network.
   ============================================================ */

/* Change this version string whenever you deploy new files.
   The old cache will be deleted and fresh files downloaded. */
const CACHE_NAME = "our-training-v1";

/* Every file the app needs to run offline */
const FILES_TO_CACHE = [
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

/* ── Install ────────────────────────────────────────────── */
/* Fires once when the service worker is first registered.
   Opens a cache and pre-downloads every app file. */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(FILES_TO_CACHE);
    })
  );
  /* Activate immediately instead of waiting for existing tabs to close */
  self.skipWaiting();
});

/* ── Activate ───────────────────────────────────────────── */
/* Fires after install. Deletes any old caches so stale
   files from previous versions do not linger. */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  /* Take control of all open pages immediately */
  self.clients.claim();
});

/* ── Fetch ──────────────────────────────────────────────── */
/* Intercepts every network request.
   Returns the cached copy when available;
   otherwise fetches from the network. */
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      /* Return the cached version if we have it */
      if (cachedResponse) {
        return cachedResponse;
      }
      /* Otherwise go to the network */
      return fetch(event.request);
    })
  );
});
