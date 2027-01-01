// Construit tout ce qui est généré : dist/hexrect.js, regles.html (depuis l'écran des règles) et sw.js (cache hors ligne).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from './bundle.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (f) => readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n');

export const PRECACHE = [
  './', 'index.html', 'regles.html', 'manifest.webmanifest', 'dist/hexrect.js',
  'src/ui/tokens.css', 'src/render/map.css', 'src/ui/ui.css',
  'src/assets/icon.svg', 'src/assets/icon-192.png', 'src/assets/icon-512.png', 'src/assets/icon-maskable-512.png', 'src/assets/apple-touch-icon.png',
];

export async function rulesPage() {
  const { rulesScreen } = await import('../src/ui/screens.js');
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Règles de HexRect</title>
    <meta name="description" content="Les règles de HexRect : blocs, caisse, combat, coupure, phases et clavier." />
    <meta name="theme-color" content="#1e1a26" />
    <link rel="icon" href="src/assets/icon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="src/ui/tokens.css" />
    <link rel="stylesheet" href="src/ui/ui.css" />
  </head>
  <body style="overflow: auto">
    <!-- Fichier généré par scripts/build.mjs à partir de src/ui/screens.js : ne pas modifier à la main. -->
    <main>${rulesScreen({ standalone: true })}</main>
  </body>
</html>
`;
}

/** Service worker : précache versionné par le contenu, jamais modifié ensuite : une publication crée un nouveau cache. */
export function serviceWorker(version) {
  return `// Fichier généré par scripts/build.mjs : ne pas modifier à la main.
const CACHE = 'hexrect-${version}';
const FILES = ${JSON.stringify(PRECACHE, null, 2)};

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
`;
}

const hashOf = (files) => {
  const h = createHash('sha1');
  for (const f of files) if (f !== './') h.update(f).update(readFileSync(join(root, f)));
  return h.digest('hex').slice(0, 10);
};

export async function buildAll() {
  writeFileSync(join(root, 'dist/hexrect.js'), bundle());
  writeFileSync(join(root, 'regles.html'), await rulesPage());
  writeFileSync(join(root, 'sw.js'), serviceWorker(hashOf(PRECACHE.filter((f) => existsSync(join(root, f))))));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildAll();
  console.log('Construit : dist/hexrect.js, regles.html, sw.js');
}
