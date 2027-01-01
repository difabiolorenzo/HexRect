import test from 'node:test';
import assert from 'node:assert/strict';
import { neighborsOf, createGame, baseCells, blockFrom, serialize, neighbors, createRng } from '../../../src/engine/index.js';

test('voisins : ligne paire et ligne impaire', () => {
  // grille 5 × 5, case (2,2) ligne paire ; case (2,1) ligne impaire
  assert.deepEqual(neighborsOf(5, 5, 12).sort((a, b) => a - b), [6, 7, 11, 13, 16, 17]);
  assert.deepEqual(neighborsOf(5, 5, 7).sort((a, b) => a - b), [2, 3, 6, 8, 12, 13]);
  assert.equal(neighborsOf(5, 5, 0).length, 2); // coin haut gauche (ligne paire)
});

test('voisinage symétrique sur toute la grille', () => {
  const nc = 7, nl = 6;
  for (let i = 0; i < nc * nl; i++) for (const n of neighborsOf(nc, nl, i)) assert.ok(neighborsOf(nc, nl, n).includes(i), `${i} <-> ${n}`);
});

test('PRNG Park-Miller : valeurs connues', () => {
  const r = createRng(1);
  r.next();
  assert.equal(r.state, 16807);
  r.next();
  assert.equal(r.state, 282475249);
});

test('même graine, même carte ; graines différentes, cartes différentes', () => {
  const a = createGame({ seed: 42 });
  const b = createGame({ seed: 42 });
  const c = createGame({ seed: 43 });
  assert.equal(serialize(a), serialize(b));
  assert.notEqual(serialize(a), serialize(c));
});

test('quatre bases connectées, protégées, avec 10 pièces, 4 cases et un Apprenti', () => {
  for (const seed of [1, 2, 3, 7, 99, 12345]) {
    const s = createGame({ seed });
    const bases = baseCells(s.nc, s.nl);
    const main = new Set(blockFrom({ ...s, cells: s.cells.map((c) => ({ ...c, owner: 1 })) }, bases[0]).filter((i) => !s.cells[i].hole));
    for (const [k, b] of bases.entries()) {
      assert.ok(main.has(b), `base ${k + 1} reliée (graine ${seed})`);
      const cell = s.cells[b];
      assert.equal(cell.building, 'capitale');
      assert.equal(cell.cash, 10);
      assert.equal(cell.owner, k + 1);
      const mine = [b, ...neighbors(s, b)].filter((i) => s.cells[i].owner === k + 1);
      assert.equal(mine.length, 5); // capitale + 4 cases
      assert.equal(mine.filter((i) => s.cells[i].unit?.rank === 1).length, 1);
    }
  }
});

test('environ 20 % de trous', () => {
  const s = createGame({ seed: 5 });
  const holes = s.cells.filter((c) => c.hole).length / s.cells.length;
  assert.ok(holes > 0.08 && holes < 0.3, `trous : ${holes}`);
});

test('sérialisation JSON aller-retour', () => {
  const s = createGame({ seed: 8 });
  assert.deepEqual(JSON.parse(serialize(s)), s);
});
