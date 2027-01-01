import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, defenseOf, blockFrom } from '../../../src/engine/index.js';
import { LESSONS, lessonById, nextLesson, startLesson, advance, currentStep, isComplete, instruction, hintCell } from '../../../src/tutorial/lessons.js';
import { renderMap } from '../../../src/render/map.js';
import { titleScreen } from '../../../src/ui/screens.js';
import { panneauLecon } from '../../../src/ui/components.js';
import { DEFAULTS, loadSettings } from '../../../src/ui/settings.js';

/** Joue une action comme le contrôleur et renvoie le signal envoyé à la leçon. */
function act(state, action) {
  const r = apply(state, 1, action);
  return { r, signal: { type: 'action', action, ok: r.ok, events: r.events, state } };
}

test('leçon 1 : la carte de départ est celle que les consignes décrivent', () => {
  const s = lessonById(1).start();
  assert.equal(s.rules, 'blocs');
  assert.deepEqual(blockFrom(s, 13).sort((a, b) => a - b), [7, 13, 14]);
  assert.equal(s.cells[7].unit.rank, 1);
  assert.equal(defenseOf(s, 15), 180); // tour voisine : 2 × 0,9
  assert.equal(defenseOf(s, 8), 0); // case libre
  assert.equal(s.over, null);
});

test('leçon 1 : la solution valide chaque étape, dans l\'ordre', () => {
  let p = startLesson(1);
  let s = lessonById(1).start();
  const step = (signal) => {
    const r = advance(p, signal);
    assert.ok(r.changed, `étape ${currentStep(p).id} non validée`);
    p = r.progress;
  };
  assert.equal(hintCell(p, { state: s, selected: null }), 7);
  step({ type: 'select', cell: 7 });
  assert.equal(hintCell(p, { state: s, selected: 7 }), 14);
  let a = act(s, { type: 'move', from: 7, to: 14 });
  assert.ok(a.r.ok);
  step(a.signal);
  s = a.r.state;
  a = act(s, { type: 'move', from: 14, to: 15 });
  assert.equal(a.r.ok, false);
  assert.match(a.r.reason, /Force 1 ≤ défense 1,8/);
  step(a.signal);
  assert.equal(hintCell(p, { state: s, selected: 14 }), 8);
  a = act(s, { type: 'move', from: 14, to: 8 });
  assert.ok(a.r.ok);
  step(a.signal);
  s = a.r.state;
  assert.equal(s.cells[8].owner, 1);
  assert.equal(currentStep(p).id, 'finir');
  assert.equal(hintCell(p, { state: s, selected: null }), null);
  step({ type: 'finish' });
  assert.ok(isComplete(p));
  assert.equal(instruction(p), '');
});

test('leçon : un signal qui ne correspond à rien ne fait pas avancer ; finir trop tôt non plus', () => {
  const p = startLesson(1);
  assert.equal(advance(p, { type: 'finish' }).changed, false);
  const s = lessonById(1).start();
  // Toucher sa capitale n'est pas une action : rien ne change.
  assert.equal(advance(p, { type: 'action', action: { type: 'recruit', cell: 13 }, ok: false, events: [], state: s }).changed, false);
  assert.match(instruction(p), /^Étape 1 sur 5\. /);
});

test('leçon : une étape faite en avance est comptée (prise avant le refus)', () => {
  let p = advance(startLesson(1), { type: 'select', cell: 7 }).progress;
  const s = lessonById(1).start();
  const { signal } = act(s, { type: 'move', from: 7, to: 8 });
  p = advance(p, signal).progress;
  assert.ok(p.done.includes('prendre'));
  assert.equal(currentStep(p).id, 'deplacer');
});

test('leçon 2 : recruter, fusionner, puis prendre la case gardée par la tour', () => {
  let p = startLesson(2);
  let s = lessonById(2).start();
  const step = (signal) => {
    const r = advance(p, signal);
    assert.ok(r.changed, `étape ${currentStep(p).id} non validée`);
    p = r.progress;
  };
  assert.equal(s.cells[13].cash, 20);
  assert.equal(hintCell(p, { state: s, selected: null, armed: null }), null);
  assert.equal(hintCell(p, { state: s, selected: null, armed: 'recruit' }), 14);
  let a = act(s, { type: 'recruit', cell: 14 });
  step(a.signal);
  s = a.r.state;
  assert.equal(hintCell(p, { state: s, selected: null }), 7);
  assert.equal(hintCell(p, { state: s, selected: 7 }), 14);
  a = act(s, { type: 'move', from: 7, to: 14 });
  assert.ok(a.r.events.some((e) => e.type === 'fusion'));
  step(a.signal);
  s = a.r.state;
  assert.equal(s.cells[14].unit.rank, 2);
  assert.equal(defenseOf(s, 15), 180);
  a = act(s, { type: 'move', from: 14, to: 15 });
  assert.ok(a.r.ok, a.r.reason);
  step(a.signal);
  s = a.r.state;
  assert.equal(s.over, null); // l'ennemi garde 16 et 22 : la leçon ne finit pas la partie
  step({ type: 'finish' });
  assert.ok(isComplete(p));
});

test('leçon 2 : recruter directement sur l\'Apprenti (renfort) vaut recrue et fusion', () => {
  const s = lessonById(2).start();
  const { r, signal } = act(s, { type: 'recruit', cell: 7 });
  assert.equal(r.state.cells[7].unit.rank, 2);
  const p = advance(startLesson(2), signal).progress;
  assert.deepEqual(p.done, ['recruter', 'fusionner']);
  assert.equal(currentStep(p).id, 'prendre');
});

test('les leçons s\'enchaînent ; le panneau de fin propose la suivante, puis une partie', () => {
  assert.equal(nextLesson(1).id, 2);
  assert.equal(nextLesson(LESSONS.at(-1).id), null);
  assert.match(panneauLecon(lessonById(1), nextLesson(1)), /data-lesson="2">Leçon 2 : Recruter et fusionner/);
  assert.match(panneauLecon(LESSONS.at(-1), null), /data-screen="partie">Jouer une partie/);
});

test('consignes courtes : 90 caractères au plus (téléphone tenu en largeur)', () => {
  for (const l of LESSONS) for (const st of l.steps) assert.ok(st.text.length <= 90, `${l.id}/${st.id} : ${st.text.length}`);
});

test('chaque leçon a un titre, une phrase à retenir et des étapes finissant par « finir »', () => {
  for (const l of LESSONS) {
    assert.ok(l.title && l.retenir && l.steps.length > 1);
    assert.equal(l.steps.at(-1).id, 'finir');
    assert.match(panneauLecon(l), new RegExp(`Leçon ${l.id} réussie`));
  }
});

test('carte : la case de la consigne est marquée et annoncée', () => {
  const s = lessonById(1).start();
  const html = renderMap(s, { hint: 14 });
  assert.equal((html.match(/class="lesson-hint"/g) || []).length, 1);
  assert.match(html, /data-cell="14"[^>]*aria-label="[^"]*case de la consigne"/);
  assert.ok(!/lesson-hint/.test(renderMap(s, {})));
});

test('écran titre : l\'Initiation en tête tant qu\'elle n\'a pas été ouverte', () => {
  const first = titleScreen({ canResume: false, settings: DEFAULTS });
  assert.match(first, /<button type="button" class="finir" data-action="lesson" data-lesson="1">Apprendre à jouer/);
  assert.match(first, /class="secondaire" data-action="screen" data-screen="partie"/);
  const later = titleScreen({ canResume: false, settings: { ...DEFAULTS, lessonSeen: true } });
  assert.match(later, /class="finir" data-action="screen" data-screen="partie"/);
  assert.match(later, /class="secondaire" data-action="lesson"/);
  assert.ok(!/Première partie/.test(later));
  const st = new Map([['hexrect.settings', JSON.stringify({ lessonSeen: 'oui' })]]);
  assert.equal(loadSettings({ getItem: (k) => st.get(k) }).lessonSeen, false);
});
