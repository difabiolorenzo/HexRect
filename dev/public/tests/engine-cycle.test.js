import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, phaseOf, ranking, settle, purgeOrder, serialize } from '../../../src/engine/index.js';
import { grid, own, cap, unit } from './helpers.js';

test('table des phases et multiplicateurs', () => {
  const table = [[1, 'Phase 1', 120, 90], [7, 'Phase 1', 120, 90], [8, 'Phase 2', 100, 120], [14, 'Phase 2', 100, 120], [15, 'Phase 3', 90, 100], [21, 'Phase 3', 90, 100], [22, 'Finale', 150, 80]];
  for (const [w, name, up, de] of table) {
    const p = phaseOf(w);
    assert.deepEqual([p.name, p.upkeep, p.defense], [name, up, de], `vague ${w}`);
  }
});

test('ordre d\'un tour : joueurs 1 à 4, puis vague suivante, messages de phase', () => {
  let s = createGame({ seed: 3 });
  const order = [];
  for (let k = 0; k < 4; k++) {
    order.push(s.current);
    s = endTurn(s).state;
  }
  assert.deepEqual(order, [1, 2, 3, 4]);
  assert.equal(s.wave, 2);
  assert.equal(s.current, 1);
  // jusqu'à la vague 8 : message de changement de phase
  let seen = false;
  while (s.wave < 8) {
    const r = endTurn(s);
    s = r.state;
    if (r.events.some((e) => e.type === 'phase' && /Phase 2 : entretien ×1, défense ×1,2/.test(e.text))) seen = true;
  }
  assert.ok(seen);
});

test('partie complète : 22 vagues puis cascade de 3 tours, classement', () => {
  let s = createGame({ seed: 11 });
  let guard = 0;
  let last;
  while (!s.over && guard++ < 400) {
    last = endTurn(s);
    s = last.state;
  }
  assert.ok(s.over, 'la partie se termine');
  assert.equal(s.wave, 22);
  assert.ok(guard <= 21 * 4 + 3 * 4 + 1);
  assert.equal(s.over.ranking.length, 4);
  assert.ok(last.events.some((e) => e.type === 'fin'));
});

test('cascade : purge 1 élément au tour 1 puis 2, unités fortes d\'abord, puis fermes récentes, puis tours', () => {
  const s = own(grid(), 1, 0, 1, 2, 3, 4, 5, 6, 7);
  cap(s, 0, 0);
  unit(s, 1, 4);
  unit(s, 2, 2);
  s.cells[3].building = 'ferme';
  s.cells[3].farmOrder = 1;
  s.cells[4].building = 'ferme';
  s.cells[4].farmOrder = 2;
  s.cells[5].building = 'tour';
  assert.deepEqual(purgeOrder(s, [0, 1, 2, 3, 4, 5, 6, 7]).map((x) => x.i), [1, 2, 4, 3, 5]);
  s.wave = 22;
  s.cascade = 1;
  const ev = [];
  settle(s, 1, ev); // revenu 8 + 8 = 16 ; entretien (30 + 6 + 1) × 1,5 = 56 → déficit
  assert.equal(s.cells[1].unit, null); // 1 élément purgé
  assert.equal(s.cells[2].unit.rank, 2);
  assert.equal(ev.at(-1).type, 'cascade');
  unit(s, 6, 4);
  s.cascade = 2;
  settle(s, 1, ev); // (30 + 6 + 1) × 1,5 = 56 > 16 : 2 éléments, les plus chers d'abord
  assert.equal(s.cells[6].unit, null);
  assert.equal(s.cells[2].unit, null);
  assert.equal(s.cells[4].building, 'ferme');
});

test('arrêt immédiat s\'il ne reste qu\'un ordre actif', () => {
  const s = grid(10, 4, [1, 2]);
  own(s, 1, 0, 1);
  cap(s, 0, 0);
  own(s, 2, 5, 6);
  cap(s, 5, 0);
  s.eliminated[3] = s.eliminated[4] = true;
  s.eliminated[2] = true;
  const r = endTurn(s);
  assert.equal(r.state.over.reason, 'dernier ordre en vie');
  assert.equal(r.state.over.winner, 1);
});

function finalists(extra) {
  const s = grid(10, 4, [1, 2]);
  s.eliminated[3] = s.eliminated[4] = true;
  own(s, 1, 0, 1, 2, 3);
  cap(s, 0, 20);
  own(s, 2, 10, 11, 12, 13);
  cap(s, 10, 20);
  extra?.(s);
  s.wave = 22;
  s.cascade = 3;
  s.current = 2;
  return s;
}

test('départage : impasse de deux empires riches, bascule sur les cases', () => {
  const s = finalists((x) => own(x, 1, 4));
  const r = endTurn(s).state;
  assert.equal(r.over.reason, 'cascade terminée');
  assert.equal(r.over.winner, 1); // 5 cases contre 4
  assert.deepEqual(r.over.ranking.map((x) => x.owner).slice(0, 2), [1, 2]);
});

test('départage : survie et solvabilité passent avant les cases', () => {
  const s = finalists((x) => {
    own(x, 1, 4, 5, 6);
    unit(x, 1, 4);
    x.cells[0].cash = 0; // joueur 1 insolvable à son bilan
  });
  s.current = 1;
  const r = endTurn(s).state;
  assert.equal(r.insolvent[1], true);
  const rk = ranking(r);
  assert.equal(rk[0].owner, 2);
});

test('égalité parfaite : l\'ordre de jeu inversé départage (le dernier gagne)', () => {
  const s = finalists();
  const rk = ranking(s);
  assert.equal(rk[0].owner, 2);
  assert.deepEqual([rk[0].cells, rk[0].net], [rk[1].cells, rk[1].net]);
});

test('micro-blocs résiduels : les cases isolées ne comptent ni en revenu ni en unités', () => {
  const s = finalists((x) => {
    own(x, 1, 7); // case isolée
    unit(x, 7, 3);
  });
  s.current = 1;
  const r = endTurn(s).state;
  assert.equal(r.cells[7].unit, null); // désertion
});

test('sauvegarde : un état en cours se sérialise et se rejoue à l\'identique', () => {
  let s = createGame({ seed: 21 });
  for (let k = 0; k < 9; k++) s = endTurn(s).state;
  const copy = JSON.parse(serialize(s));
  assert.equal(serialize(endTurn(copy).state), serialize(endTurn(s).state));
});
