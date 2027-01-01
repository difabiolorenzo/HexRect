import test from 'node:test';
import assert from 'node:assert/strict';
import { balanceReport, analyzeGame } from '../../../src/ai/balance.js';

test('rapport d\'équilibrage : forme et cohérence sur 3 petites parties', () => {
  const r = balanceReport({ games: 3, seed: 1, nc: 9, nl: 8 });
  assert.equal(r.wins.reduce((a, b) => a + b, 0), 3);
  assert.equal(r.endedByCascadePct + r.endedByLastOrderPct, 100);
  for (const k of ['impasse', 'microBlocks', 'farmsNigredo', 'snowball', 'hoarding']) assert.ok(r[k], k);
  assert.ok(r.hoarding.maxCash <= 60);
});

test('mesure d\'une partie : déterministe', () => {
  assert.deepEqual(analyzeGame({ seed: 4, nc: 9, nl: 8 }), analyzeGame({ seed: 4, nc: 9, nl: 8 }));
});
