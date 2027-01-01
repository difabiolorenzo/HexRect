import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PRECACHE, rulesPage, serviceWorker } from '../../../scripts/build.mjs';
import { createAudio, soundsFor, clampVolume, TONES, SCALES } from '../../../src/ui/audio.js';

const read = (f) => readFileSync(new URL(`../../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('chaque fichier du précache existe', () => {
  for (const f of PRECACHE.filter((f) => f !== './')) assert.ok(existsSync(new URL(`../../../${f}`, import.meta.url)), f);
});

test('regles.html et sw.js sont à jour (npm run build)', async () => {
  assert.ok(read('regles.html') === (await rulesPage()), 'regles.html périmé : lancer npm run build');
  const m = read('sw.js').match(/hexrect-([0-9a-f]{10})/);
  assert.ok(m && read('sw.js') === serviceWorker(m[1]), 'sw.js périmé : lancer npm run build');
});

test('page de règles autonome : sans script, avec lien vers le jeu', async () => {
  const html = await rulesPage();
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /href="index\.html"/);
  assert.match(html, /<title>Règles de HexRect<\/title>/);
});

test('manifeste et index : icônes, thème, aucune ressource externe', () => {
  const man = JSON.parse(read('manifest.webmanifest'));
  assert.equal(man.display, 'standalone');
  assert.ok(man.icons.some((i) => i.purpose === 'maskable'));
  for (const i of man.icons) assert.ok(existsSync(new URL(`../../../${i.src}`, import.meta.url)), i.src);
  const html = read('index.html');
  for (const k of ['rel="manifest"', 'rel="apple-touch-icon"', 'name="theme-color"', 'name="description"', 'property="og:title"']) assert.ok(html.includes(k), k);
  assert.doesNotMatch(html + read('src/ui/ui.css') + read('src/ui/tokens.css'), /https?:\/\//);
});

test('icônes PNG valides', () => {
  for (const [f, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180]]) {
    const b = readFileSync(new URL(`../../../src/assets/${f}`, import.meta.url));
    assert.equal(b.subarray(1, 4).toString(), 'PNG');
    assert.equal(b.readUInt32BE(16), size);
  }
});

test('sons : volume borné, événements filtrés, sans contexte audio tout est silencieux', () => {
  assert.equal(clampVolume(150), 100);
  assert.equal(clampVolume(-3), 0);
  assert.equal(clampVolume('x'), 0);
  assert.deepEqual(soundsFor([{ type: 'prise', player: 2 }, { type: 'prise', player: 2 }, { type: 'refus', player: 2 }]), ['prise']);
  assert.deepEqual(soundsFor([{ type: 'ferme', player: 1 }, { type: 'inconnu', player: 1 }]), ['bati']);
  assert.ok(soundsFor(Array(10).fill(0).map((_, i) => ({ type: ['prise', 'fusion', 'chute', 'vague'][i % 4], player: 1 }))).length <= 3);
  const a = createAudio({});
  a.unlock();
  a.setVolume(80);
  a.play('prise');
  assert.equal(a.state.unlocked, false);
  assert.ok(Object.keys(SCALES).length === 4 && TONES.fin.length > 0);
});

test('page en ligne : le service worker ne s\'enregistre qu\'en http(s)', () => {
  assert.match(read('src/main.js'), /\^https\?:\$/);
});
