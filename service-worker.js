const CACHE = "haqq-oss-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
  "./design.js",
  "./classifier.js",
  "./case-facts.js",
  "./router-weights.js",
  "./style.css",
  "./icon.svg",
  "./manifest.webmanifest",
];
const shell = new Set(ASSETS.map((path) => new URL(path, self.registration.scope).href));
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("haqq-oss-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
// Never intercept, store or replay API, admin, export or arbitrary URLs.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !shell.has(request.url)) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(request))
      .then((hit) => hit || fetch(request)),
  );
});
