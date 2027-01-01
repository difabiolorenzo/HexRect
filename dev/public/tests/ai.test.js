import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, serialize } from '../../../src/engine/index.js';
import { playTurn, playGame, LEVELS } from '../../../src/ai/index.js';
import { grid, own, cap, unit } from './helpers.js';

test('déterministe : même graine, même partie', () => {
  const a = playGame(createGame({ seed: 5 }));
  const b = playGame(createGame({ seed: 5 }));
  assert.equal(serialize(a), serialize(b));
  assert.notEqual(serialize(a), serialize(playGame(createGame({ seed: 6 }))));
});

test('ne modifie pas l\'état reçu et ne joue que des actions légales', () => {
  const s = createGame({ seed: 2 });
  const before = serialize(s);
  const r = playTurn(s); // apply lève une erreur si l'IA tente une action refusée
  assert.equal(serialize(s), before);
  assert.ok(r.events.every((e) => e.type !== 'refus'));
});

test('chaque niveau mène une partie à son terme', () => {
  for (const level of Object.keys(LEVELS)) {
    const end = playGame(createGame({ seed: 9 }), { level });
    assert.ok(end.over, level);
  }
});

test('attaque en priorité la capitale ennemie', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  own(s, 2, 1, 2, 3);
  s.eliminated[3] = s.eliminated[4] = true;
  cap(s, 10, 5);
  cap(s, 2, 5);
  unit(s, 11, 3);
  s.wave = 1;
  const r = playTurn(s);
  assert.ok(r.events.some((e) => e.type === 'prise' && e.cell === 2));
});

test('recrue seulement sous le seuil de prudence', () => {
  const s = own(grid(), 1, 0, 1, 2, 3, 4, 5);
  cap(s, 0, 30);
  s.wave = 1;
  s.current = 1;
  const r = playTurn(s, { level: 'facile' });
  assert.ok(r.events.filter((e) => e.type === 'recrue').length <= LEVELS.facile.maxRecruits);
});
