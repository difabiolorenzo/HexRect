import test from 'node:test';
import assert from 'node:assert/strict';
import { upkeepOf, blockStats, blocksOf, settle, analyse, apply, farmCost, towerCost } from '../../../src/engine/index.js';
import { grid, own, cap, unit } from './helpers.js';

// Ligne 0 d'une carte 10 × 4 : cases 0 à 9 ; ligne 1 : 10 à 19.
test('entretien : arrondi au plafond, une seule fois sur le total du bloc', () => {
  assert.equal(upkeepOf(2, 120), 3); // 2,4 → 3
  assert.equal(upkeepOf(3, 90), 3); // 2,7 → 3
  assert.equal(upkeepOf(10, 100), 10);
  assert.equal(upkeepOf(0, 150), 0);
  // 2 + 2 : arrondi du total (4,8 → 5), pas unité par unité (3 + 3)
  assert.equal(upkeepOf(4, 120), 5);
});

test('revenu : +1 par case, +4 par ferme, zéro sans capitale', () => {
  const s = own(grid(), 1, 0, 1, 2, 3);
  cap(s, 0);
  s.cells[1].building = 'ferme';
  assert.equal(blockStats(s, blocksOf(s, 1)[0]).income, 4 + 4);
  s.cells[0].building = null;
  assert.equal(blockStats(s, blocksOf(s, 1)[0]).income, 0);
});

test('bilan : encaisse, paie, plafonne la caisse à 60', () => {
  const s = own(grid(), 1, 0, 1, 2, 3);
  cap(s, 0, 58);
  s.wave = 8; // Albedo, entretien ×1,00
  settle(s, 1, []);
  assert.equal(s.cells[0].cash, 60);
});

test('déficit : caisse à 0 et purge de l\'unité la plus haute', () => {
  const s = own(grid(), 1, 0, 1, 2);
  cap(s, 0, 0);
  unit(s, 1, 3);
  unit(s, 2, 1);
  const ev = [];
  settle(s, 1, ev); // revenu 3, entretien (14 + 2) × 1,2 = 20
  assert.equal(s.cells[1].unit, null);
  assert.equal(s.cells[2].unit.rank, 1);
  assert.equal(s.cells[0].cash, 0);
  assert.ok(s.insolvent[1]);
  assert.match(ev.at(-1).text, /entretien 20/);
});

test('désertion : unité d\'un bloc sans capitale', () => {
  const s = own(grid(), 1, 0, 1, 5);
  cap(s, 0);
  unit(s, 5, 2);
  s.cells[1].owner = 1;
  s.cells[5].owner = 1; // case 5 isolée (ligne 0, colonne 5)
  const ev = [];
  settle(s, 1, ev);
  assert.equal(s.cells[5].unit, null);
  assert.ok(ev.some((e) => e.type === 'desertion'));
});

test('coût des fermes : 12 + 4 par ferme, adjacente à la capitale ou à une ferme', () => {
  const s = own(grid(), 1, 0, 1, 2, 3, 4);
  cap(s, 0, 60);
  assert.equal(farmCost(s, 1), 12);
  assert.equal(analyse(s, 1, { type: 'farm', cell: 3 }).ok, false); // ne touche pas la capitale
  let r = apply(s, 1, { type: 'farm', cell: 1 });
  assert.ok(r.ok);
  assert.equal(r.state.cells[0].cash, 48);
  assert.equal(farmCost(r.state, 1), 16);
  r = apply(r.state, 1, { type: 'farm', cell: 2 }); // touche la ferme 1
  assert.ok(r.ok);
  assert.equal(r.state.cells[2].farmOrder, 2);
});

test('tours : 15 + 5 par tour, 1 par tranche de 4 cases, jamais adjacentes', () => {
  const s = own(grid(), 1, 0, 1, 2, 3, 4, 5, 6, 7, 8);
  cap(s, 0, 60);
  assert.equal(towerCost(s, [0, 1, 2, 3, 4, 5, 6, 7, 8]), 15);
  let r = apply(s, 1, { type: 'tower', cell: 5 });
  assert.ok(r.ok);
  assert.equal(r.state.cells[0].cash, 45);
  assert.match(analyse(r.state, 1, { type: 'tower', cell: 6 }).reason, /adjacentes|tranche/);
  r = apply(r.state, 1, { type: 'tower', cell: 8 }); // 9 cases : limite 2
  assert.ok(r.ok);
  assert.equal(r.state.cells[0].cash, 45 - 20);
  assert.match(analyse(r.state, 1, { type: 'tower', cell: 2 }).reason, /tranche de 4/);
});

test('recrue : 10 pièces, renfort monte le rang, refus si caisse trop basse', () => {
  const s = own(grid(), 1, 0, 1, 2);
  cap(s, 0, 25);
  let r = apply(s, 1, { type: 'recruit', cell: 1 });
  assert.equal(r.state.cells[1].unit.rank, 1);
  r = apply(r.state, 1, { type: 'recruit', cell: 1 });
  assert.equal(r.state.cells[1].unit.rank, 2);
  const bad = apply(r.state, 1, { type: 'recruit', cell: 2 });
  assert.equal(bad.ok, false);
  assert.match(bad.reason, /10 pièces, caisse du bloc 5/);
  assert.equal(bad.events[0].type, 'refus');
});
