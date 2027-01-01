// Vérifie la syntaxe de tous les fichiers .js/.mjs (sans dépendance).
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const skip = new Set(['node_modules', '.git']);
const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.m?js$/.test(e.name)) files.push(p);
  }
};
walk('.');

let failed = false;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) {
    failed = true;
    console.error(r.stderr);
  }
}
console.log(`${files.length} fichiers vérifiés${failed ? ', erreurs' : ''}.`);
process.exit(failed ? 1 : 0);
