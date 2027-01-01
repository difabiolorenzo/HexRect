// Prépare le dossier _site/ (fichiers publiés : GitHub Pages ou n'importe quel hébergement statique).
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAll, PRECACHE } from './build.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
await buildAll();
const out = join(root, '_site');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of [...PRECACHE.filter((f) => f !== './'), 'sw.js']) {
  mkdirSync(join(out, f, '..'), { recursive: true });
  cpSync(join(root, f), join(out, f));
}
console.log('_site/ prêt.');
