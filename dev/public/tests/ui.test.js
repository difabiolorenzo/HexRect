import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../../../src/engine/index.js';
import { formatOf, LOG_LINES, isCompact, hasLegend } from '../../../src/ui/format.js';
import { bandeau, jauge, maisons, ordres, boutonFinir, journal, legende, conseil, panneauFin, activeBlock } from '../../../src/ui/components.js';
import { loadSettings, saveSettings, seedFrom, DEFAULTS } from '../../../src/ui/settings.js';
import { journalLines } from '../../../src/ui/game.js';
import { titleScreen, newGameScreen, infoScreen, settingsScreen, rulesScreen } from '../../../src/ui/screens.js';

test('les cinq formats du design system', () => {
  assert.equal(formatOf(390, 844), 'portrait');
  assert.equal(formatOf(844, 390), 'paysage');
  assert.equal(formatOf(884, 800), 'pliable');
  assert.equal(formatOf(1180, 820), 'tablette');
  assert.equal(formatOf(1440, 900), 'ordinateur');
  assert.deepEqual(LOG_LINES, { portrait: 1, paysage: 1, pliable: 4, tablette: 2, ordinateur: 7 });
  assert.ok(isCompact('portrait') && isCompact('paysage') && !isCompact('pliable'));
  assert.ok(!hasLegend('portrait') && hasLegend('ordinateur'));
});

test('bandeau : vague, badge de phase, frise de 22 segments masquée aux lecteurs d\'écran', () => {
  const s = { ...createGame({ seed: 1 }), wave: 8 };
  const html = bandeau(s);
  assert.match(html, /Vague 8\/22/);
  assert.match(html, /data-phase="albedo">Phase 2</);
  assert.match(html, /<ol class="frieze" aria-hidden="true">/);
  assert.equal((html.match(/<li class="f /g) || []).length, 22);
  assert.equal((html.match(/is-current/g) || []).length, 1);
  assert.match(html, /Entretien normal, défense \+20 %\./);
  assert.match(bandeau({ ...s, wave: 22 }), />Finale<[^]*Entretien \+50 %, défense −20 %\./);
  assert.doesNotMatch(bandeau(createGame({ seed: 1, rules: 'conseil' })), /badge/, 'phases sans effet en règles « Conseil »');
});

test('jauge de caisse : seuils 80 % et 100 %, solde signé, rôle img', () => {
  const s = createGame({ seed: 1 });
  const mk = (due) => jauge(s, { cash: 12, income: 10, due, net: 10 - due });
  assert.match(mk(7), /jauge-ok/);
  assert.match(mk(9), /jauge-warn/);
  assert.match(mk(11), /jauge-danger/);
  assert.match(mk(11), /−1\/tour/);
  assert.match(mk(7), /\+3\/tour/);
  assert.match(mk(7), /role="img" aria-label="Caisse du bloc : 12 sur 60 pièces/);
});

test('ordres : prix, état armé, version compacte sans description', () => {
  const s = createGame({ seed: 1 });
  const active = activeBlock(s, 1);
  assert.equal(active.cash, 10);
  const wide = ordres(s, active, 'farm', 'ordinateur');
  assert.match(wide, /data-order="farm" aria-pressed="true"/);
  assert.match(wide, /Bâtir une ferme, 12 pièces\. \+4 pièces, sans entretien/);
  assert.match(wide, /trop-cher/); // ferme 12 > caisse 10
  assert.ok(!/ordre-desc/.test(ordres(s, active, null, 'portrait')));
});

test('maisons : 4 ordres, sceaux, éliminé à part', () => {
  const s = createGame({ seed: 1 });
  s.eliminated[3] = true;
  const html = maisons(s, 'ordinateur');
  assert.match(html, /en-colonne/);
  assert.match(html, /Vous/);
  assert.equal((html.match(/<li class="maison/g) || []).length, 4);
  assert.match(html, /is-out/);
  assert.match(maisons(s, 'portrait'), /en-ligne/);
});

test('journal : zone polie, plus récent en premier, nombre de lignes par format', () => {
  const lines = Array.from({ length: 9 }, (_, k) => ({ text: `ligne ${k}` }));
  assert.match(journal(lines, 'ordinateur'), /aria-live="polite"/);
  assert.equal((journal(lines, 'ordinateur').match(/<li/g) || []).length, 7);
  assert.equal((journal(lines, 'portrait').match(/<li/g) || []).length, 1);
  assert.match(journal(lines, 'tablette'), /class="recent">ligne 0/);
});

test('bouton Finir : libellé de la vague 22, légende réservée aux formats en liste', () => {
  const s = createGame({ seed: 1 });
  assert.match(boutonFinir(s), />Finir la vague</);
  assert.match(boutonFinir({ ...s, wave: 22 }), />Clore la vague 22</);
  assert.equal(legende('portrait'), '');
  assert.match(legende('pliable'), /Liaison ennemie/);
});

test('panneau de fin : titre selon le vainqueur, dialogue, un seul bouton', () => {
  const s = createGame({ seed: 1 });
  const win = panneauFin(s, 'cascade terminée', 1);
  assert.match(win, /role="dialog"[^>]*aria-label="Victoire"/);
  assert.match(win, /Nouvelle partie/);
  assert.equal((win.match(/<button/g) || []).length, 1);
  assert.match(panneauFin(s, 'chute', 2), /L’ordre du Soufre l’emporte/);
  assert.equal((win.match(/<li/g) || []).length, 4);
  s.insolvent[3] = true;
  assert.match(panneauFin(s, 'cascade terminée', 1), /Mercure<\/span><span class="sort">en faillite/);
});

test('conseils : seulement aux premières vagues, selon le contexte', () => {
  const s = createGame({ seed: 1 });
  assert.match(conseil(s, { tutorial: true }), /Touchez une de vos unités/);
  assert.match(conseil(s, { tutorial: true, selected: 3 }), /Violet/);
  assert.match(conseil(s, { tutorial: true, armed: 'farm' }), /case vide/);
  assert.equal(conseil({ ...s, wave: 4 }, { tutorial: true }), '');
  assert.equal(conseil(s, { tutorial: false }), '');
});

test('réglages : valeurs par défaut, sauvegarde, graine', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.deepEqual(loadSettings(storage), DEFAULTS);
  saveSettings({ ...DEFAULTS, level: 'difficile', seed: '42' }, storage);
  assert.equal(loadSettings(storage).level, 'difficile');
  assert.equal(seedFrom({ seed: '42' }), 42);
  assert.equal(seedFrom({ seed: '' }, () => 0.5) > 0, true);
  assert.deepEqual(loadSettings({ getItem: () => '{pas du json' }), DEFAULTS);
});

test('journal : filtre les événements des IA, garde les refus', () => {
  const lines = journalLines([
    { type: 'bilan', owner: 2, text: 'bilan IA' },
    { type: 'bilan', owner: 1, text: 'bilan vous' },
    { type: 'prise', player: 3, text: 'prise IA' },
    { type: 'recrue', player: 3, text: 'recrue IA' },
    { type: 'refus', player: 1, text: 'refus' },
    { type: 'coupure', owner: 2, text: 'Coupure : bloc coupé.' },
  ]);
  assert.deepEqual(lines.map((l) => l.text), ['bilan vous', 'prise IA', 'refus', 'bloc coupé !']);
});

test('écrans : titre (Reprendre inactif sans sauvegarde), nouvelle partie, règles, réglages', () => {
  assert.match(titleScreen({ canResume: false }), /data-action="resume" disabled/);
  assert.ok(!/resume"[^>]*disabled/.test(titleScreen({ canResume: true })));
  assert.match(rulesScreen(), /Phase 1/);
  assert.doesNotMatch(titleScreen({ canResume: true }), /<select/, 'aucun choix de partie sur l\'écran titre');
  const menu = titleScreen({ canResume: true });
  assert.equal((menu.split('</section>')[0].match(/<button/g) || []).length, 4, 'quatre boutons au menu');
  assert.match(menu, /data-screen="info" aria-label="Informations et règles"/);
  assert.match(infoScreen(), /data-screen="rules"[^]*Clavier[^]*version \d/);
  assert.match(settingsScreen(DEFAULTS), /data-action="import"[^]*data-import/);
  assert.doesNotMatch(settingsScreen(DEFAULTS), /data-screen="rules"/);
  assert.match(settingsScreen(DEFAULTS, 'Fichier <refusé>'), /role="alert">Fichier &lt;refusé/);
  assert.match(rulesScreen(), /data-screen="info">Retour/);
  const partie = newGameScreen(DEFAULTS);
  for (const name of ['rules', 'mode', 'players', 'level', 'seed', 'size']) {
    assert.ok(partie.includes(`name="${name}"`), name);
    assert.ok(!settingsScreen(DEFAULTS).includes(`name="${name}"`), `${name} absent des réglages`);
  }
  assert.match(partie, /data-screen="title">Retour[^]*data-action="new-game">Lancer la partie/);
  assert.match(settingsScreen(DEFAULTS), /name="volume"[^]*reducedMotion[^]*tutorial/);
});
