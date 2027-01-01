import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../../../src/engine/index.js';
import { playTurn } from '../../../src/ai/index.js';
import { renderMap } from '../../../src/render/map.js';

// Garde-fous larges (≈ 30 × la mesure habituelle) : ils détectent une régression, pas une micro-variation.
test('carte 13 × 12 : rendu SVG sous 50 ms', () => {
  let s = createGame({ seed: 3, nc: 13, nl: 12 });
  for (let k = 0; k < 40; k++) s = playTurn(s).state;
  renderMap(s, { perspective: 1 }); // échauffement
  const t = performance.now();
  for (let k = 0; k < 10; k++) renderMap(s, { perspective: 1 });
  const per = (performance.now() - t) / 10;
  assert.ok(per < 50, `${per.toFixed(1)} ms`);
});

test('tour d\'une IA sous 150 ms sur une carte 13 × 12', () => {
  let s = createGame({ seed: 3, nc: 13, nl: 12 });
  for (let k = 0; k < 40; k++) s = playTurn(s).state;
  const t = performance.now();
  playTurn(s);
  assert.ok(performance.now() - t < 150);
});
