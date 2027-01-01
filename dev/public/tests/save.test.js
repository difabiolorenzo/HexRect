import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, serialize } from '../../../src/engine/index.js';
import { playTurn } from '../../../src/ai/index.js';
import { makeSave, validateSave, saveToStorage, loadFromStorage, clearSave, parseImport, exportText, exportName, SAVE_KEY } from '../../../src/ui/save.js';
import { DEFAULTS, loadSettings } from '../../../src/ui/settings.js';
import { startApp } from '../../../src/ui/game.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
};
const game = (state, extra = {}) => ({ state, level: 'normal', log: [{ type: 'vague', text: 'Vague.' }], ...extra });

/** Partie jouée par l'IA jusqu'à la vague demandée, au tour du joueur 1. */
function playTo(seed, wave) {
  let s = createGame({ seed });
  while (s.wave < wave) s = playTurn(s).state;
  while (s.current !== 1) s = playTurn(s).state;
  return s;
}

test('aller-retour : stockage → reprise identique, rejouable', () => {
  const s = playTo(5, 6);
  const st = memory();
  assert.ok(saveToStorage(makeSave(game(s), DEFAULTS), st));
  const back = loadFromStorage(st);
  assert.equal(back.state.wave, 6);
  assert.equal(serialize(back.state), serialize(s));
  // la suite de la partie est identique à celle de l'original
  const a = endTurn(back.state).state;
  const b = endTurn(s).state;
  assert.equal(serialize(a), serialize(b));
});

test('la sauvegarde reste petite en fin de partie', () => {
  const s = playTo(3, 21);
  const text = exportText(makeSave(game(s), DEFAULTS));
  assert.ok(text.length < 60_000, `taille ${text.length}`);
});

test('validation : refuse les fichiers incohérents avec un message clair', () => {
  const ok = makeSave(game(createGame({ seed: 1 })), DEFAULTS);
  assert.equal(validateSave(ok), null);
  const mut = (f) => { const c = structuredClone(ok); f(c); return validateSave(c); };
  assert.match(validateSave(null), /illisible/);
  assert.match(mut((c) => { c.format = 'autre'; }), /pas une partie HexRect/);
  assert.match(mut((c) => { c.version = 9; }), /Version de sauvegarde/);
  assert.match(mut((c) => { c.version = 1; }), /ancienne version/);
  assert.match(mut((c) => { delete c.state.rules; }), /Règles de partie/);
  assert.match(mut((c) => { c.state.cells.pop(); }), /nombre de cases/);
  assert.match(mut((c) => { c.state.cells[0].unit = { rank: 9, attacked: false }; }), /unité est invalide/);
  assert.match(mut((c) => { c.state.cells[0].owner = 7; }), /case est invalide/);
  assert.match(mut((c) => { c.state.wave = 40; }), /Vague invalide/);
  assert.match(mut((c) => { c.state.current = 3; }), /tour de l'ordre 1/);
  assert.match(mut((c) => { c.state.over = { winner: 1 }; }), /terminée/);
  assert.match(mut((c) => { c.state.eliminated[1] = true; }), /éliminé/);
  assert.match(mut((c) => { c.state.players = [1, 2, 3]; }), /Liste des ordres/);
  for (const level of ['x', 'toString']) assert.match(mut((c) => { c.level = level; }), /Niveau inconnu/);
  for (const journal of [5, 'x', [null]]) assert.match(mut((c) => { c.journal = journal; }), /Journal invalide/);
  for (const rng of [0, 1.5, 2147483647]) assert.match(mut((c) => { c.state.rng = rng; }), /État aléatoire/);
  assert.equal(mut((c) => { delete c.level; delete c.journal; }), null);
  assert.equal(mut((c) => { c.state.log = []; }), null); // sauvegardes d'avant la suppression du journal du moteur
});

test('import : JSON invalide, fichier étranger, partie valide', () => {
  assert.equal(parseImport('{pas du json').ok, false);
  assert.match(parseImport('{"a":1}').error, /pas une partie HexRect/);
  const save = makeSave(game(createGame({ seed: 77 })), DEFAULTS);
  const r = parseImport(exportText(save));
  assert.ok(r.ok);
  assert.equal(r.save.seed, 77);
  assert.equal(exportName(save), 'hexrect-graine77-vague1.json');
});

test('stockage : corrompu ou absent → null ; plein → false sans exception ; effacement', () => {
  const st = memory();
  assert.equal(loadFromStorage(st), null);
  st.setItem(SAVE_KEY, '{cassé');
  assert.equal(loadFromStorage(st), null);
  st.setItem(SAVE_KEY, JSON.stringify({ format: 'hexrect-save', version: 1, state: {} }));
  assert.equal(loadFromStorage(st), null);
  const full = { setItem() { throw new Error('quota'); } };
  assert.equal(saveToStorage({}, full), false);
  assert.ok(saveToStorage(makeSave(game(createGame({ seed: 1 })), DEFAULTS), st));
  assert.ok(loadFromStorage(st));
  clearSave(st);
  assert.equal(loadFromStorage(st), null);
});

test('le niveau de l\'IA fait partie de la sauvegarde', () => {
  const save = makeSave(game(createGame({ seed: 1 }), { level: 'difficile' }), DEFAULTS);
  assert.equal(save.level, 'difficile');
});

test('niveau inconnu : refusé par l\'IA, remplacé dans les réglages stockés', () => {
  assert.throws(() => playTurn(createGame({ seed: 1 }), { level: 'x' }), /Niveau inconnu/);
  const st = memory();
  st.setItem('hexrect.settings', JSON.stringify({ level: 'x' }));
  assert.equal(loadSettings(st).level, DEFAULTS.level);
});

test('stockage interdit par le navigateur : le jeu démarre quand même', () => {
  const root = { dataset: {}, addEventListener() {} };
  const window = { get localStorage() { throw new Error('SecurityError'); }, document: root, addEventListener() {}, clearTimeout() {} };
  startApp(root, { window });
  assert.match(root.innerHTML, /data-screen="partie"/);
});
