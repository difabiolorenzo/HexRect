import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, emptyState, analyse, apply, endTurn, ranking, resistanceOf, councilCosts, incomeOf, serialize, neighbors } from '../../../src/engine/index.js';
import { playGame, playTurn } from '../../../src/ai/index.js';
import { makeSave, validateSave } from '../../../src/ui/save.js';
import { DEFAULTS, loadSettings } from '../../../src/ui/settings.js';
import { jauge, ordres, conseil, legende, panneauFin } from '../../../src/ui/components.js';
import { councilTargets } from '../../../src/render/targets.js';
import { renderMap } from '../../../src/render/map.js';
import { newGameScreen } from '../../../src/ui/screens.js';

/** Ligne de cases 0 à 9 : l'ordre 1 tient 0 et 1, l'ordre 2 tient 3 et 4 ; la case 2 est libre. */
function line(purse = 50) {
  const s = emptyState(10, 5, 1, 2);
  s.rules = 'conseil';
  for (const [i, owner] of [[0, 1], [1, 1], [3, 2], [4, 2]]) s.cells[i].owner = owner;
  s.purse = [0, purse, purse];
  return s;
}
const play = (s, player, type, cell) => {
  const r = apply(s, player, { type, cell });
  assert.ok(r.ok, r.reason);
  return r.state;
};

test('assaut : une case libre tombe en 1, une case occupée en 2, une case fortifiée en 4', () => {
  let s = line();
  assert.equal(resistanceOf(s, 2), 1);
  s = play(s, 1, 'assault', 2);
  assert.equal(s.cells[2].owner, 1);
  assert.equal(resistanceOf(s, 3), 2);
  s.cells[3].building = 'fort';
  assert.equal(resistanceOf(s, 3), 4);
  for (let k = 0; k < 3; k++) s = play(s, 1, 'assault', 3);
  assert.equal(s.cells[3].owner, 2);
  s = play(s, 1, 'assault', 3);
  assert.deepEqual([s.cells[3].owner, s.cells[3].building, s.cells[3].wear], [1, null, 0]);
});

test('usure : elle reste après la fin du tour ; un village survit à la prise', () => {
  let s = line();
  s.cells[3].building = 'village';
  s = play(s, 1, 'assault', 2);
  s = play(s, 1, 'assault', 3);
  s = endTurn(endTurn(s).state).state;
  assert.equal(s.current, 1);
  assert.equal(resistanceOf(s, 3), 1);
  s = play(s, 1, 'assault', 3);
  assert.deepEqual([s.cells[3].owner, s.cells[3].building], [1, 'village']);
});

test('prix : +1 pièce tous les 4 assauts, remis à zéro au tour suivant', () => {
  let s = line();
  const paid = [];
  for (let k = 0; k < 9; k++) {
    const cell = [...neighbors(s, 0), ...neighbors(s, 1), ...neighbors(s, 2), 11, 12, 13, 21, 22, 23, 24].find((i) => analyse(s, 1, { type: 'assault', cell: i }).ok);
    const before = s.purse[1];
    s = play(s, 1, 'assault', cell);
    paid.push(before - s.purse[1]);
  }
  assert.deepEqual(paid, [1, 1, 1, 1, 2, 2, 2, 2, 3]);
  assert.equal(councilCosts(endTurn(s).state).assault, 1);
});

test('refus : portée, propriété, bâtiment en place, bourse, tour', () => {
  const s = line(1);
  const why = (type, cell, player = 1) => analyse(s, player, { type, cell }).reason;
  assert.match(why('assault', 4), /toucher/);
  assert.match(why('assault', 0), /déjà à vous/);
  assert.match(why('village', 3), /ses propres cases/);
  assert.match(why('village', 0), /2 pièces, bourse 1/);
  assert.match(why('assault', 2, 2), /Ce n'est pas le tour/);
  assert.match(why('recruit', 0), /Action inconnue/);
  s.purse[1] = 9;
  s.cells[0].building = 'fort';
  assert.match(why('village', 0), /occupée/);
  assert.equal(apply(s, 1, { type: 'village', cell: 0 }).events[0].type, 'refus');
});

test('revenu : versé au début du tour, village compris, réduit à la vague 1 pour les premiers', () => {
  let s = line(0);
  s.cells[3].building = 'village';
  assert.equal(incomeOf(s, 2), 4);
  s = endTurn(s).state;
  assert.equal(s.purse[2], 4);
  s = endTurn(s).state;
  assert.deepEqual([s.wave, s.purse[1]], [2, 2]);
  const g = createGame({ rules: 'conseil', seed: 3 });
  assert.equal(g.purse[1], 2); // 40 % de 5 cases
});

test('élimination à la dernière case, et fin de partie', () => {
  let s = line();
  s.cells[4].owner = 0;
  for (const i of [2, 3, 3]) s = play(s, 1, 'assault', i);
  assert.ok(s.eliminated[2]);
  assert.equal(s.over.winner, 1);
  assert.equal(endTurn(s).ok, false);
});

test('vague 22 : la partie s\'arrête sans cascade, le plus de cases l\'emporte', () => {
  let s = line();
  s.wave = 22;
  s.cells[5].owner = 2;
  s = endTurn(endTurn(s).state).state;
  assert.equal(s.over.reason, 'dernière vague terminée');
  assert.equal(s.over.winner, 2);
  assert.deepEqual(ranking(s).map((r) => r.cells), [3, 2]);
});

test('départ : même île que les règles « Blocs », sans capitale, unité ni caisse', () => {
  for (const mode of ['classique', 'repartition']) {
    const a = createGame({ seed: 8, mode });
    const b = createGame({ seed: 8, mode, rules: 'conseil' });
    assert.deepEqual(b.cells.map((c) => [c.hole, c.owner]), a.cells.map((c) => [c.hole, c.owner]));
    assert.ok(b.cells.every((c) => !c.building && !c.unit && !c.cash));
  }
  assert.throws(() => createGame({ rules: 'x' }), /Règles inconnues/);
});

test('IA : chaque départ, nombre d\'équipes et niveau va au bout, à l\'identique pour une même graine', () => {
  for (const mode of ['classique', 'repartition']) for (const players of [2, 3, 4, 5, 6]) for (const level of ['facile', 'normal', 'difficile']) {
    const opts = { nc: 9, nl: 10, seed: 5, players, mode, rules: 'conseil' };
    const end = playGame(createGame(opts), { level });
    assert.ok(end.over, `${mode} ${players} ${level}`);
    assert.ok(end.purse.every((n) => n >= 0));
    if (level === 'normal') assert.equal(serialize(end), serialize(playGame(createGame(opts), { level })));
  }
  assert.throws(() => playTurn(createGame({ rules: 'conseil' }), { level: 'x' }), /Niveau inconnu/);
});

test('sauvegarde : partie en cours acceptée, bourse et bâtiments vérifiés', () => {
  let s = createGame({ rules: 'conseil', seed: 2 });
  while (s.wave < 5 || s.current !== 1) s = playTurn(s).state;
  const save = makeSave({ state: s, level: 'normal', log: [] }, DEFAULTS);
  assert.equal(validateSave(save), null);
  const mut = (f) => { const c = structuredClone(save); f(c.state); return validateSave(c); };
  assert.match(mut((x) => { x.purse[1] = -1; }), /Bourse/);
  assert.match(mut((x) => { x.cells[0].building = 'ferme'; }), /bâtiment/);
  assert.match(mut((x) => { x.cells[0].wear = 9; }), /case est invalide/);
});

test('interface : bourse, trois ordres, cibles, conseils, légende, choix des règles', () => {
  const s = createGame({ rules: 'conseil', seed: 2 });
  assert.match(jauge(s, null), /Bourse 2[^]*\+5\/vague/);
  const html = ordres(s, null, 'assault', 'ordinateur');
  assert.match(html, /data-order="assault" aria-pressed="true"[^>]*aria-label="Lancer un assaut, 1 pièce\./);
  assert.equal((html.match(/<button/g) || []).length, 3);
  assert.match(html, /trop-cher/); // fort 3 > bourse 2
  const t = councilTargets(s, 1, 'assault');
  assert.ok(t.enemy.size > 0 && t.own.size === 0);
  assert.equal(councilTargets(s, 1, 'village').own.size, 5);
  assert.match(conseil(s, { tutorial: true, armed: 'assault' }), /pointillé/);
  assert.match(legende('ordinateur', s), /Résistance/);
  assert.match(panneauFin(s, 'chute', 2), /plus aucune case/);
  const map = renderMap(s, { targets: t });
  assert.match(map, /résistance 2/);
  assert.equal((map.match(/class="defense-dots"/g) || []).length, s.cells.filter((c) => !c.hole).length, 'points aussi sous les cases libres');
  assert.match(conseil(s, { tutorial: true, armed: 'assault', compact: true }), /pointillé/);
  assert.doesNotMatch(map, /link-diamond/);
  assert.match(newGameScreen({ ...DEFAULTS, rules: 'conseil' }), /value="conseil" selected/);
  assert.equal(loadSettings({ getItem: () => '{"rules":"x"}' }).rules, 'blocs');
});
