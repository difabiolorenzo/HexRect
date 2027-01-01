import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bundle } from '../../../scripts/bundle.mjs';

test('dist/hexrect.js est à jour (lancer `npm run build` après une modification de src/)', () => {
  const onDisk = readFileSync(new URL('../../../dist/hexrect.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(onDisk === bundle(), 'dist/hexrect.js est périmé : lancer npm run build');
});

test('index.html charge un script classique, pas de module (compatible file://)', () => {
  const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
  assert.match(html, /<script src="dist\/hexrect\.js">/);
  assert.ok(!/type="module"/.test(html));
});
