import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, apply } from '../../../src/engine/index.js';
import { renderMap, describeCell } from '../../../src/render/map.js';
import { GLYPHS } from '../../../src/render/glyphs.js';
import { computeTargets } from '../../../src/render/targets.js';
import { origin, mapSize, ROW_STEP, TILE_W, TILE_H, FACE_H, FLANK } from '../../../src/render/geometry.js';
import { grid, own, cap, unit } from './helpers.js';

test('géométrie : tuile 60 × 80, pas vertical × 0,866, lignes impaires décalées', () => {
  assert.ok(Math.abs(FACE_H + FLANK - TILE_H) < 1e-9);
  assert.ok(Math.abs(ROW_STEP - TILE_W * 0.866) < 1e-9);
  assert.deepEqual(origin(10, 0), { x: 0, y: 0 });
  assert.equal(origin(10, 10).x, 30);
  assert.ok(Math.abs(origin(10, 20).y - 2 * ROW_STEP) < 1e-9);
  assert.equal(mapSize(13, 12).width, 13 * 60 + 30);
});

test('rendu : une île par case non vide, filigrane masqué aux lecteurs d\'écran', () => {
  const s = createGame({ seed: 3 });
  const svg = renderMap(s, { perspective: 1 });
  const holes = s.cells.filter((c) => c.hole).length;
  assert.equal((svg.match(/data-cell=/g) || []).length, s.cells.length - holes);
  assert.match(svg, /<g class="watermark" aria-hidden="true"/);
  assert.match(svg, /data-phase="nigredo"/);
  assert.equal((svg.match(/class="house-\d-rock"/g) || []).length, s.cells.length - holes - s.cells.filter((c) => !c.hole && !c.owner).length);
  assert.ok(!/<script|onclick/i.test(svg));
});

test('thème de phase selon la vague', () => {
  const s = createGame({ seed: 1 });
  for (const [w, k] of [[1, 'nigredo'], [8, 'albedo'], [15, 'rubedo'], [22, 'cloture']]) {
    assert.match(renderMap({ ...s, wave: w }), new RegExp(`data-phase="${k}"`));
  }
});

test('étiquette complète de case (accessibilité)', () => {
  const s = createGame({ seed: 1 });
  const capital = s.cells.findIndex((c) => c.building === 'capitale');
  assert.match(describeCell(s, capital), /ordre 1 .*capitale, caisse 10/);
});

test('cibles : contour pointillé, défense à dépasser, losange doré sur les liaisons ennemies', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  own(s, 2, 1, 2, 3);
  cap(s, 10, 5);
  cap(s, 2, 5);
  unit(s, 11, 3);
  s.wave = 8;
  const targets = computeTargets(s, 1, 11);
  assert.ok(targets.enemy.has(2));
  assert.ok(targets.own.size > 0);
  const svg = renderMap(s, { selected: 11, targets, perspective: 1 });
  assert.match(svg, /class="target-enemy"/);
  assert.match(svg, /class="target-own"/);
  assert.match(svg, /class="face house-1 selected-ring"/);
  assert.match(svg, /stroke-dasharray|class="target-enemy" d="M30 9L52 21.5V47.5L30 60L8 47.5V21.5Z"/);
  assert.match(svg, /data-cell="2"[^]*?class="defense-dots" d="M30 56h.01"/); // capitale 1 × 1,2 en Albedo : force 2 requise, 1 point
  assert.ok((svg.match(/class="link-diamond"/g) || []).length >= 1); // case 2 est une liaison du bloc 1-2-3
});

test('animations : marque la prise par rapport à l\'état précédent', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  own(s, 2, 1, 2, 3);
  cap(s, 10, 5);
  cap(s, 3, 5);
  unit(s, 11, 4);
  const r = apply(s, 1, { type: 'move', from: 11, to: 2 });
  assert.ok(r.ok);
  assert.match(renderMap(r.state, {}, s), /class="island o1 anim-take" data-cell="2"/);
});

test('île du design system : dessus, flanc, pastille « prête », glyphe estompé, sans sceau', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  own(s, 2, 1, 2, 3);
  cap(s, 10, 5);
  cap(s, 2, 5);
  unit(s, 11, 1);
  unit(s, 12, 2);
  unit(s, 3, 1);
  s.cells[12].unit.attacked = true;
  const svg = renderMap(s, { perspective: 1 });
  assert.match(svg, /d="M30 2L58 18V51L30 67L2 51V18Z"/);
  assert.match(svg, /d="M2 50L30 67L58 50L57 58L46 64L41 72L31 79L21 70L13 66L3 58Z"/);
  assert.equal((svg.match(/class="unit-ready"/g) || []).length, 1); // seule l'unité 11 : la 12 a attaqué, la 3 est adverse
  assert.match(svg, /data-cell="11"[^]*?class="unit-ready"/);
  assert.match(svg, /data-cell="12"[^]*?glyph-spent/);
  assert.ok(!/href="#g-seal-/.test(svg.split('</defs>')[1]));
  assert.match(describeCell(s, 11), /peut encore attaquer/);
  assert.match(describeCell(s, 12), /a déjà attaqué/);
});

test('unité sur un bâtiment : bâtiment en médaillon en bas à gauche, rang en bas à droite', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  cap(s, 10, 5);
  unit(s, 10, 2);
  const svg = renderMap(s, { perspective: 1 });
  assert.match(svg, /class="badge"[^>]*><use class="glyph glyph-small" href="#g-capitale" x="6.5" y="37.5" width="13"/);
  assert.match(svg, /<text class="rank" x="47" y="49"/);
});

test('icônes des cases : 42 px de large, silhouettes pleines, points de défense contenus dans la case', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  cap(s, 10, 5);
  unit(s, 11, 4);
  const svg = renderMap(s, { perspective: 1 });
  assert.match(svg, /href="#g-capitale" x="9" y="9" width="42"/);
  assert.match(svg, /href="#g-unit-4" x="9" y="9" width="42"/);
  for (const id of ['unit-1', 'unit-2', 'unit-3', 'unit-4', 'capitale', 'ferme', 'tour', 'village', 'fort']) assert.match(GLYPHS[id], /fill="currentColor"/);
  for (const [, d] of svg.matchAll(/class="defense-dots" d="([^"]+)"/g)) for (const [, x] of d.matchAll(/M([\d.]+) /g)) assert.ok(x >= 12 && x <= 48);
});

test('mouvement : le vol, la pièce perdue et la phase sortante s\'ajoutent à un balisage déjà dans son état final', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  own(s, 2, 1, 2, 3);
  cap(s, 10, 5);
  cap(s, 3, 5);
  unit(s, 11, 4);
  const r = apply(s, 1, { type: 'move', from: 11, to: 2 });
  const svg = renderMap(r.state, { fx: { move: { from: 11, to: 2, rank: 4 } } }, s);
  assert.match(svg, /class="island o1 anim-take" data-cell="2"[^>]*--d:240ms/);
  assert.match(svg, /class="face house-2 ancien"/); // la couleur de l'ancien ordre s'efface
  assert.match(svg, /<g class="effets" aria-hidden="true">[^]*class="vol" style="--dx:-?\d/);

  const lost = structuredClone(s);
  lost.cells[11].unit = null;
  assert.match(renderMap(lost, { fx: { lost: new Set([11]) } }, s), /anim-purge" data-cell="11"[^]*class="perdu"/);
  assert.ok(!/anim-purge/.test(renderMap(lost, {}, s))); // unité partie ailleurs : pas une perte

  assert.match(renderMap({ ...s, wave: 8 }, {}, { ...s, wave: 7 }), /class="map-bg phase-sortante" data-phase="nigredo"/);
  assert.ok(!/anim-|phase-sortante|class="corps"/.test(renderMap(s, {}, s)));
});

test('cases jouables : chaque cible porte son retard, qui grandit avec la distance à l\'unité', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12, 13);
  cap(s, 10, 5);
  unit(s, 11, 1);
  const svg = renderMap(s, { selected: 11, targets: { own: new Set([12, 13]), enemy: new Set([1]) } });
  const delay = (i) => Number(svg.match(new RegExp(`data-cell="${i}"[^]*?class="target-\\w+"[^>]*--d:(\\d+)ms`))[1]);
  assert.ok(delay(12) > 0 && delay(13) > delay(12));
  assert.equal(delay(1) > 0, true);
});

test('unité prête : elle sautille à votre tour seulement, sélectionnée ou non', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  own(s, 2, 1, 2, 3);
  cap(s, 10, 5);
  cap(s, 2, 5);
  unit(s, 11, 1);
  unit(s, 12, 1);
  unit(s, 3, 1);
  s.cells[12].unit.attacked = true;
  const count = (state, view) => (renderMap(state, view).match(/class="pret"/g) || []).length;
  assert.equal(count(s), 1); // ni la 12, qui a attaqué, ni la 3, adverse
  assert.equal(count(s, { selected: 11 }), 1);
  assert.equal(count({ ...s, current: 2 }), 0);
});

test('rosace : elle tourne autour de son centre, dans un cadre de découpe fixe', () => {
  assert.match(renderMap(createGame({ seed: 3 })), /clip-path="url\(#map-clip\)"><g transform="translate\([\d. ]+\)"><g class="rosace"><circle r=/);
});
