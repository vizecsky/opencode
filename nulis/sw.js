/* Service worker: simpan kerangka aplikasi agar bisa dibuka tanpa internet.
   Data novel sendiri ada di IndexedDB, bukan di sini. */

const CACHE = "nulis-v3";
const BERKAS = [
  "./",
  "index.html",
  "app.css",
  "app.js",
  "epub.js",
  "ekspor-epub.js",
  "vendor/jszip.min.js",
  "manifest.webmanifest",
  "ikon.svg",
  "ikon-maskable.svg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BERKAS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((kunci) => Promise.all(kunci.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const minta = e.request;
  if (minta.method !== "GET" || !new URL(minta.url).origin.startsWith(location.origin)) return;

  e.respondWith(
    caches.match(minta).then((simpanan) => {
      if (simpanan) return simpanan;
      return fetch(minta)
        .then((jawab) => {
          const salinan = jawab.clone();
          caches.open(CACHE).then((c) => c.put(minta, salinan)).catch(() => {});
          return jawab;
        })
        .catch(() => caches.match("index.html"));
    })
  );
});
