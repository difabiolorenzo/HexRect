import test from 'node:test';
import assert from 'node:assert/strict';
import { regroup, blocksOf, linkCells } from '../../../src/engine/index.js';
import { grid, own, cap } from './helpers.js';

test('blocs connectés par faction', () => {
  const s = own(grid(), 1, 0, 1, 2, 5, 6);
  const sizes = blocksOf(s, 1).map((b) => b.length).sort();
  assert.deepEqual(sizes, [2, 3]);
});

test('scission : segment coupé reçoit une capitale à caisse vide', () => {
  const s = own(grid(), 1, 0, 1, 2, 3, 4, 5);
  cap(s, 0, 20);
  s.cells[3].owner = 0; // coupe 0-1-2 | 4-5
  const ev = [];
  regroup(s, ev);
  const caps = s.cells.map((c, i) => [c, i]).filter(([c]) => c.building === 'capitale' && c.owner === 1);
  assert.equal(caps.length, 2);
  assert.ok(ev.some((e) => e.type === 'coupure' && /0 pièce/.test(e.text)));
  const newCap = caps.find(([, i]) => i === 4 || i === 5)[0];
  assert.equal(newCap.cash, 0);
  assert.equal(s.cells[0].cash, 20);
});

test('fusion de caisses plafonnée à 60', () => {
  const s = own(grid(), 1, 0, 1, 2, 3, 4);
  cap(s, 0, 40);
  cap(s, 4, 40);
  const ev = [];
  regroup(s, ev);
  const caps = s.cells.filter((c) => c.building === 'capitale' && c.owner === 1);
  assert.equal(caps.length, 1);
  assert.equal(caps[0].cash, 60);
});

test('bloc d\'une seule case : pas de capitale ; ordre sans capitale éliminé', () => {
  const s = own(grid(10, 4, [2]), 2, 0);
  cap(s, 0, 5);
  const ev = [];
  regroup(s, ev);
  assert.equal(s.cells[0].building, null);
  assert.ok(s.eliminated[2]);
  assert.equal(s.cells[0].owner, 0);
});

test('cases de liaison (points d\'articulation)', () => {
  const s = own(grid(), 1, 0, 1, 2); // ligne : 0-1-2, la case 1 est la liaison
  assert.deepEqual([...linkCells(s, blocksOf(s, 1)[0])], [1]);
  const t = own(grid(), 1, 0, 1, 10, 11); // pas de liaison dans un petit amas
  assert.equal(linkCells(t, blocksOf(t, 1)[0]).size, 0);
});
