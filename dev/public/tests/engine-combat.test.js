import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, apply, defenseOf } from '../../../src/engine/index.js';
import { grid, own, cap, unit } from './helpers.js';

// Ligne 0 : cases 0 à 9. Attaquant en 0-1-2 (capitale en 0), défenseur en 3-4-5 (capitale en 5).
function duel() {
  const s = own(grid(10, 4, [1, 2]), 1, 0, 1, 2);
  own(s, 2, 3, 4, 5, 6);
  cap(s, 0, 10);
  cap(s, 4, 10);
  s.wave = 8; // Albedo : défense ×1,2
  return s;
}

test('défense : max rang / capitale 1 / tour 2 sur la case et ses voisines alliées, × phase', () => {
  const s = duel();
  unit(s, 4, 2);
  assert.equal(defenseOf(s, 3), 240); // voisin allié de rang 2 × 1,2
  s.wave = 1;
  assert.equal(defenseOf(s, 3), 180); // × 0,9
  s.cells[5].building = 'tour';
  assert.equal(defenseOf(s, 4), 180); // max(2, tour 2) × 0,9
  assert.equal(defenseOf(s, 0), 90); // capitale 1 × 0,9
});

test('seuils : la prise exige une force strictement supérieure', () => {
  const s = duel();
  unit(s, 2, 1);
  unit(s, 3, 1); // défense 1 × 1,2 = 1,2
  assert.equal(analyse(s, 1, { type: 'move', from: 2, to: 3 }).ok, false);
  s.wave = 1; // 1 × 0,9 = 0,9 < 1
  assert.equal(analyse(s, 1, { type: 'move', from: 2, to: 3 }).ok, true);
  s.wave = 8;
  s.cells[2].unit.rank = 2; // 2 > 1,2
  assert.equal(analyse(s, 1, { type: 'move', from: 2, to: 3 }).ok, true);
  const r = analyse({ ...s, wave: 8 }, 1, { type: 'move', from: 2, to: 4 });
  assert.equal(r.ok, false); // 4 ne touche pas le bloc
});

test('refus : le motif donne la règle et les chiffres', () => {
  const s = duel();
  unit(s, 2, 1);
  unit(s, 3, 1);
  const r = apply(s, 1, { type: 'move', from: 2, to: 3 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /Force 1 ≤ défense 1,2/);
});

test('prise : propriétaire, bâtiment détruit, une attaque par tour', () => {
  const s = duel();
  unit(s, 2, 2);
  s.cells[3].building = 'ferme';
  const r = apply(s, 1, { type: 'move', from: 2, to: 3 });
  assert.ok(r.ok);
  assert.equal(r.state.cells[3].owner, 1);
  assert.equal(r.state.cells[3].building, null);
  assert.equal(r.state.cells[3].unit.attacked, true);
  assert.equal(r.state.cells[2].unit, null);
  assert.match(r.events[0].text, /défense 1,2 < 2/);
  const again = apply(r.state, 1, { type: 'move', from: 3, to: 4 });
  assert.equal(again.ok, false);
  assert.match(again.reason, /déjà attaqué/);
  assert.equal(s.cells[3].owner, 2); // l'état d'origine n'est pas modifié
});

test('coupure de front : prendre une case de liaison coupe le bloc ennemi', () => {
  const s = own(grid(10, 4, [1, 2]), 2, 0, 1, 2, 3, 4);
  own(s, 1, 10, 11, 12, 13);
  cap(s, 4, 9);
  cap(s, 13, 5);
  unit(s, 12, 3);
  const r = apply(s, 1, { type: 'move', from: 12, to: 2 }); // 0-1 | 3-4 : 0-1 perd sa capitale
  assert.ok(r.ok);
  assert.ok(r.events.some((e) => e.type === 'coupure' && /0 pièce/.test(e.text)));
  assert.equal(r.state.cells[0].building === 'capitale' || r.state.cells[1].building === 'capitale', true);
  assert.equal(r.state.cells[4].cash, 9);
});

test('capitale prise : nouvelle capitale à caisse vide ; dernier ordre adverse éliminé → fin', () => {
  const s = own(grid(10, 4, [1, 2]), 1, 10, 11, 12);
  own(s, 2, 1, 2, 3, 4);
  s.eliminated[3] = s.eliminated[4] = true;
  cap(s, 10, 10);
  cap(s, 2, 30);
  unit(s, 11, 4);
  let r = apply(s, 1, { type: 'move', from: 11, to: 2 }); // 11 (c1,r1) touche 1 et 2
  assert.ok(r.ok);
  assert.ok(r.events.some((e) => e.type === 'coupure'));
  assert.equal(r.state.over, null); // 1 et 3 restent : bloc de 2 cases, capitale neuve
  assert.equal(r.state.cells[1].owner, 2);
  const capCell = r.state.cells.find((c) => c.owner === 2 && c.building === 'capitale');
  assert.equal(capCell.cash, 0);
  unit(r.state, 2, 4);
  r.state.cells[2].unit.attacked = false;
  r = apply(r.state, 1, { type: 'move', from: 2, to: 3 });
  assert.ok(r.ok);
  assert.ok(r.state.eliminated[2]);
  assert.equal(r.state.over.winner, 1);
});

test('fusion : somme des rangs, maximum 4', () => {
  const s = own(grid(), 1, 0, 1, 2);
  cap(s, 0, 10);
  unit(s, 1, 2);
  unit(s, 2, 2);
  let r = apply(s, 1, { type: 'move', from: 1, to: 2 });
  assert.ok(r.ok);
  assert.equal(r.state.cells[2].unit.rank, 4);
  unit(r.state, 1, 1);
  const bad = apply(r.state, 1, { type: 'move', from: 1, to: 2 });
  assert.equal(bad.ok, false);
  assert.match(bad.reason, /1 \+ 4 = 5 > 4/);
});

test('tour du joueur : refus hors de son tour', () => {
  const s = duel();
  unit(s, 2, 2);
  assert.match(apply(s, 2, { type: 'recruit', cell: 4 }).reason, /pas le tour/);
});
