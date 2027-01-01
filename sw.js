// Fichier généré par scripts/build.mjs : ne pas modifier à la main.
const CACHE = 'hexrect-aad4757ca5';
const FILES = [
  "./",
  "index.html",
  "regles.html",
  "manifest.webmanifest",
  "dist/hexrect.js",
  "src/ui/tokens.css",
  "src/render/map.css",
  "src/ui/ui.css",
  "src/assets/icon.svg",
  "src/assets/icon-192.png",
  "src/assets/icon-512.png",
  "src/assets/icon-maskable-512.png",
  "src/assets/apple-touch-icon.png"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('hexrect-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit ?? fetch(req).catch((err) => {
        if (req.mode === 'navigate') return cache.match('index.html');
        throw err;
      });
    }),
  );
});
