import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLYPHS } from '../../../src/render/glyphs.js';

const css = readFileSync(new URL('../../../src/ui/tokens.css', import.meta.url), 'utf8');

/** Variables de :root, puis surcharges par phase. */
function vars(block) {
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)) out[m[1]] = m[2];
  return out;
}
const root = vars(css.slice(css.indexOf(':root'), css.indexOf('/* Les quatre thèmes')));
const phases = {};
for (const m of css.matchAll(/\[data-phase='(\w+)'\]\s*\{([^}]*)\}/g)) phases[m[1]] = vars(m[2]);

const lum = (hex) => {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const c = (name, theme) => (theme ? phases[theme][name] : undefined) ?? root[name];

test('les quatre thèmes de phase sont définis', () => {
  assert.deepEqual(Object.keys(phases).sort(), ['albedo', 'cloture', 'nigredo', 'rubedo']);
});

// [texte, fond, usage] : tout texte exige 4,5:1.
const TEXT = [
  ['ink', 'surface', 'texte principal'], ['ink-phrase', 'surface', 'phrase de phase'], ['ink-soft', 'surface', 'légende'],
  ['ink-muted', 'surface', 'journal ancien'], ['ink', 'surface-raised', 'bouton d\'ordre'], ['ink-soft', 'surface-raised', 'description d\'ordre'],
  ['gold', 'surface', 'titre, prix'], ['gold', 'surface-raised', 'prix payable'], ['price-ko', 'surface-raised', 'prix trop cher'], ['price-ko', 'surface', 'message d\'erreur'],
  ['surface', 'gold', 'bouton Finir la vague'], ['surface', 'parchment', 'panneau de fin'], ['parchment', 'surface', 'bouton inversé'],
  ['price-ok-active', 'parchment', 'prix payable, ordre actif'], ['price-ko-active', 'parchment', 'prix trop cher, ordre actif'],
  ['surface', 'parchment', 'ordre actif'],
  ['gauge-ok', 'surface', 'solde, jauge verte'], ['gauge-warn', 'surface', 'solde, jauge orange'], ['gauge-danger', 'surface', 'solde, jauge rouge'],
  ['house-ink-light', 'house-2', 'glyphe et rang, Soufre'], ['house-ink-light', 'house-3', 'glyphe et rang, Mercure'], ['house-ink-light', 'house-4', 'glyphe et rang, Sel'],
  ['house-5-ink', 'house-5', 'glyphe et rang, Plomb'], ['house-ink-light', 'house-6', 'glyphe et rang, Vitriol'],
  ['house-1-ink', 'house-1', 'glyphe et rang, vous'], ['house-free-ink', 'house-free', 'glyphe, île libre'],
  ['house-1-ink', 'house-1', 'sceau dans la pastille'], ['house-ink-light', 'surface', 'défense dans sa pastille sombre'],
];
for (const [fg, bg, usage] of TEXT) {
  test(`contraste texte 4,5:1 : ${usage} (${fg} sur ${bg})`, () => {
    const ratio = contrast(c(fg), c(bg));
    assert.ok(ratio >= 4.5, `${fg} ${c(fg)} sur ${bg} ${c(bg)} = ${ratio.toFixed(2)}`);
  });
}

for (const theme of ['nigredo', 'albedo', 'rubedo', 'cloture']) {
  test(`contraste du badge de phase 4,5:1 (${theme})`, () => {
    const ratio = contrast(c('phase-badge-ink', theme), c('phase-badge', theme));
    assert.ok(ratio >= 4.5, `${theme} : ${ratio.toFixed(2)}`);
  });
  test(`anneau de focus lisible sur la carte (${theme}) : l'or ou le contour sombre atteint 3:1`, () => {
    const bg = c('phase-map', theme);
    const best = Math.max(contrast(c('focus'), bg), contrast(c('surface'), bg));
    assert.ok(best >= 3, `${theme} : ${best.toFixed(2)}`);
  });
}

test('anneau de focus 3:1 sur le fond de l\'interface', () => {
  assert.ok(contrast(c('focus'), c('surface')) >= 3);
  assert.ok(contrast(c('focus'), c('surface-raised')) >= 3);
  assert.ok(contrast(c('gold'), c('surface-raised')) >= 3); // bord de l'ordre actif
});

test('Albedo : l\'île libre garde son flanc et son bord, distincts de leur dessus', () => {
  const mapCss = readFileSync(new URL('../../../src/render/map.css', import.meta.url), 'utf8');
  assert.match(mapCss, /\.house-free-rock\s*\{[^}]*var\(--house-free-rock\)[^}]*stroke:/);
  assert.match(mapCss, /\.house-free\s*\{[^}]*\}[^]*\.house-free\s*\{[^}]*stroke: var\(--house-free-rock\)/);
  assert.ok(contrast(c('house-free-rock'), c('house-free')) >= 1.5);
});

test('les ordres se distinguent sans la couleur : sceaux tous différents', () => {
  const seals = [1, 2, 3, 4, 5, 6].map((k) => GLYPHS[`seal-${k}`]);
  assert.ok(seals.every(Boolean));
  assert.equal(new Set(seals).size, 6);
});

test('cibles tactiles : les composants interactifs déclarent au moins 48 px', () => {
  const ui = readFileSync(new URL('../../../src/ui/ui.css', import.meta.url), 'utf8');
  assert.match(readFileSync(new URL('../../../src/ui/tokens.css', import.meta.url), 'utf8'), /--target-min: 48px/);
  assert.match(ui, /\.finir \{[^}]*min-height: var\(--target-min\)/);
  assert.match(ui, /\.secondaire \{[^}]*min-height: var\(--target-min\)/);
  assert.match(ui, /\.ordre \{[^}]*min-height: 68px/);
  assert.match(ui, /\[data-format='portrait'\] \.ordre[^{]*\{[^}]*min-height: 52px/);
});
