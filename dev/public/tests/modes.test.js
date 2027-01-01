import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, baseCells, blocksOf, capitalOf, neighbors, serialize, apply } from '../../../src/engine/index.js';
import { playTurn } from '../../../src/ai/index.js';
import { makeSave, validateSave } from '../../../src/ui/save.js';
import { loadSettings, DEFAULTS, SIZES, AUTO_SIZES } from '../../../src/ui/settings.js';
import { maisons, panneauFin, conseil } from '../../../src/ui/components.js';
import { newGameScreen } from '../../../src/ui/screens.js';

const COUNTS = [2, 3, 4, 5, 6];
const ALL_SIZES = [...Object.values(SIZES), ...Object.values(AUTO_SIZES)];

test('équipes : de 2 à 6, bases disjointes sur toutes les tailles de carte', () => {
  for (const [nc, nl] of ALL_SIZES) for (const players of COUNTS) {
    const s = createGame({ nc, nl, players, seed: 3 });
    const zones = baseCells(nc, nl, players).flatMap((b) => [b, ...neighbors(s, b)]);
    assert.equal(new Set(zones).size, zones.length, `${nc}x${nl}, ${players} équipes`);
    for (const p of s.players) assert.equal(s.cells.filter((c) => c.owner === p).length, 5);
  }
  for (const players of [1, 7, 2.5]) assert.throws(() => createGame({ players }), /2 à 6/);
  assert.throws(() => createGame({ mode: 'x' }), /Mode inconnu/);
});

test('répartition : aucune case libre, parts égales, une capitale par bloc, aucune unité', () => {
  for (const [nc, nl] of ALL_SIZES) for (const players of COUNTS) for (let seed = 1; seed <= 5; seed++) {
    const s = createGame({ nc, nl, players, seed, mode: 'repartition' });
    const land = s.cells.filter((c) => !c.hole);
    assert.ok(land.every((c) => c.owner >= 1 && c.owner <= players && !c.unit));
    const counts = s.players.map((p) => land.filter((c) => c.owner === p).length);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, counts.join());
    assert.ok(!s.eliminated.some(Boolean));
    for (const p of s.players) {
      for (const b of blocksOf(s, p)) assert.equal(capitalOf(s, b) !== null, b.length > 1);
      assert.ok(land.some((c) => c.owner === p && c.cash >= 10), `ordre ${p} peut recruter`);
    }
  }
});

test('répartition : même graine, même carte ; le joueur peut recruter puis prendre une case', () => {
  const opts = { seed: 42, mode: 'repartition' };
  const s = createGame(opts);
  assert.equal(serialize(s), serialize(createGame(opts)));
  const block = blocksOf(s, 1).find((b) => b.length > 1 && capitalOf(s, b).cash >= 10);
  const cell = block.find((i) => !s.cells[i].building);
  const r = apply(s, 1, { type: 'recruit', cell });
  assert.ok(r.ok);
  const to = block.flatMap((i) => neighbors(s, i)).find((i) => !s.cells[i].hole && s.cells[i].owner !== 1);
  assert.ok(apply(r.state, 1, { type: 'move', from: cell, to }).ok);
});

test('chaque mode et chaque nombre d\'équipes va au bout ; l\'IA attaque en répartition', () => {
  for (const mode of ['classique', 'repartition']) for (const players of COUNTS) {
    let s = createGame({ nc: 9, nl: 10, seed: 5, players, mode });
    const events = [];
    for (let k = 0; k < 1000 && !s.over; k++) {
      const r = playTurn(s);
      s = r.state;
      events.push(...r.events);
    }
    assert.ok(s.over, `${mode} ${players}`);
    if (mode === 'repartition') assert.ok(events.some((e) => e.type === 'prise' && e.player > 1));
  }
});

test('sauvegarde : 2 à 6 équipes, mode vérifié', () => {
  for (const mode of ['classique', 'repartition']) for (const players of COUNTS) {
    const save = makeSave({ state: createGame({ players, mode }), level: 'normal', log: [] }, DEFAULTS);
    assert.equal(validateSave(save), null);
  }
  const save = makeSave({ state: createGame({ players: 2 }), level: 'normal', log: [] }, DEFAULTS);
  save.state.mode = 'x';
  assert.match(validateSave(save), /Mode de départ/);
  delete save.state.mode;
  assert.equal(validateSave(save), null);
  save.state.cells[0].owner = 3;
  assert.match(validateSave(save), /case est invalide/);
});

test('interface : choix sur l\'écran « Nouvelle partie », réglages invalides corrigés, six ordres affichés', () => {
  const html = newGameScreen({ ...DEFAULTS, mode: 'repartition', players: 6 });
  assert.match(html, /value="repartition" selected/);
  assert.match(html, /value="6" selected/);
  const stored = (v) => loadSettings({ getItem: () => JSON.stringify(v) });
  assert.deepEqual(stored({ mode: 'x', players: 9 }), DEFAULTS);
  assert.equal(stored({ players: 6 }).players, 6);
  const s = createGame({ players: 6, mode: 'repartition' });
  assert.equal((maisons(s, 'portrait').match(/<li/g) || []).length, 6);
  assert.doesNotMatch(maisons(s, 'portrait'), /NaN/);
  assert.match(panneauFin(s, 'chute', 6), /L’ordre du Vitriol l’emporte/);
  assert.match(conseil(s, { tutorial: true }), /Armez Recrue/);
});
