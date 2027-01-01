import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../../../src/engine/index.js';
import { moveFocus, firstFocus, shortcutFor } from '../../../src/ui/keyboard.js';
import { renderMap } from '../../../src/render/map.js';
import { grid } from './helpers.js';

test('flèches gauche et droite : même ligne, trous sautés, bords respectés', () => {
  const s = grid(); // 10 × 4, aucun trou
  assert.equal(moveFocus(s, 12, 'ArrowRight'), 13);
  assert.equal(moveFocus(s, 12, 'ArrowLeft'), 11);
  assert.equal(moveFocus(s, 10, 'ArrowLeft'), 10);
  assert.equal(moveFocus(s, 19, 'ArrowRight'), 19);
  s.cells[13].hole = true;
  assert.equal(moveFocus(s, 12, 'ArrowRight'), 14);
});

test('flèches haut et bas : case la plus proche à l\'horizontale dans la ligne voisine', () => {
  const s = grid();
  // case 12 = (2, ligne 0, x = 120) ; ligne 1 décalée de 30 : colonnes 1 (x 90) et 2 (x 150) à égalité → la plus à gauche
  assert.equal(moveFocus(s, 2, 'ArrowDown'), 11);
  assert.equal(moveFocus(s, 11, 'ArrowUp'), 1);
  assert.equal(moveFocus(s, 3, 'ArrowUp'), 3); // rien au-dessus de la ligne 0
  s.cells[11].hole = true;
  assert.equal(moveFocus(s, 2, 'ArrowDown'), 12);
});

test('la navigation ne tombe jamais sur un trou et peut parcourir toute la carte', () => {
  const s = createGame({ seed: 4 });
  let at = firstFocus(s, 1);
  const seen = new Set([at]);
  for (let k = 0; k < 400; k++) {
    const key = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][k % 4];
    at = moveFocus(s, at, key);
    assert.equal(s.cells[at].hole, false);
    seen.add(at);
  }
  assert.ok(seen.size > 5);
});

test('focus de départ : la capitale du joueur', () => {
  const s = createGame({ seed: 1 });
  assert.equal(s.cells[firstFocus(s, 1)].building, 'capitale');
});

test('focus itinérant : une seule île a tabindex 0', () => {
  const s = createGame({ seed: 1 });
  const svg = renderMap(s, { focus: firstFocus(s, 1) });
  assert.equal((svg.match(/tabindex="0"/g) || []).length, 1);
  assert.match(svg, /role="button"/);
});

test('raccourcis', () => {
  const key = (k, extra = {}) => shortcutFor({ key: k, ...extra });
  assert.deepEqual(key('2'), { action: 'arm', index: 1 });
  assert.equal(key('F').action, 'finish');
  assert.equal(key('f').action, 'finish');
  assert.equal(key('z', { ctrlKey: true }).action, 'undo');
  assert.equal(key('Escape').action, 'cancel');
  assert.equal(key('f', { ctrlKey: true }), null); // Ctrl+F reste au navigateur
  assert.equal(key('x'), null);
});
