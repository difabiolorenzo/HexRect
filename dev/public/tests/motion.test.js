import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame } from '../../../src/engine/index.js';
import { TURN_MS, addEffects } from '../../../src/ui/motion.js';
import { boutonFinir, maisons, outils, cartonPhase } from '../../../src/ui/components.js';

const read = (f) => readFileSync(new URL(`../../../${f}`, import.meta.url), 'utf8');

test('effets tirés des événements : pertes, coupure, assaut, refus ; ils s\'accumulent', () => {
  const a = addEffects({ move: { from: 1, to: 2 } }, [{ type: 'faillite', purged: [4, 5] }, { type: 'coupure', cell: 7 }]);
  const b = addEffects(a, [{ type: 'desertion', cell: 9 }, { type: 'assaut', cell: 3 }, { type: 'refus', action: { type: 'move', from: 0, to: 0 } }]);
  assert.deepEqual([...b.lost], [4, 5, 9]);
  assert.deepEqual([...b.cut], [7]);
  assert.deepEqual([...b.hit], [3]);
  assert.equal(b.refused, 0);
  assert.deepEqual(b.move, { from: 1, to: 2 });
  assert.deepEqual([...a.lost], [4, 5]);
});

test('la durée d\'un tour adverse est celle du token --dur-turn', () => {
  assert.match(read('src/ui/tokens.css'), new RegExp(`--dur-turn: ${TURN_MS}ms`));
});

test('mouvement réduit : aucune animation ni transition hors de [data-motion=\'normal\']', () => {
  for (const f of ['src/render/map.css', 'src/ui/ui.css']) {
    for (const m of read(f).matchAll(/([^{}]+)\{[^{}]*\b(?:animation|transition):/g)) assert.match(m[1], /\[data-motion='normal'\]/, `${f} :${m[1]}`);
  }
});

test('tour adverse : le bouton dit qui joue, l\'ordre est mis en avant', () => {
  const s = createGame({ seed: 1 });
  assert.match(boutonFinir({ ...s, current: 3 }, 2), /data-action="finish"[^>]*>Soufre joue… Passer</);
  assert.match(boutonFinir(s, 4), />Finir la vague</); // c'est déjà de nouveau votre tour
  assert.equal((maisons(s, 'ordinateur', 2).match(/is-playing/g) || []).length, 1);
  assert.ok(!/is-playing/.test(maisons(s, 'ordinateur')));
});

test('bouton Animations : absent si le système réduit déjà le mouvement ; carton de phase décoratif', () => {
  assert.match(outils(true), /data-action="motion">Animations : oui</);
  assert.match(outils(false), /Animations : non</);
  assert.ok(!/data-action="motion"/.test(outils(null)));
  assert.match(cartonPhase({ ...createGame({ seed: 1 }), wave: 15 }), /aria-hidden="true"[^]*Phase 3[^]*Entretien −10 %, défense normale\./);
  assert.equal(cartonPhase(createGame({ seed: 1, rules: 'conseil' })), '', 'phases sans effet en règles « Conseil »');
});
