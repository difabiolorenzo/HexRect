// Contrôleur : écrans, boucle de partie (vous = ordre 1, une à cinq IA), délégation des clics.
import { createGame, apply, endTurn, analyse, ranking, UNIT_NAMES, isCouncil } from '../engine/index.js';
import { playTurn } from '../ai/index.js';
import { createMapView } from '../render/view.js';
import { computeTargets, councilTargets } from '../render/targets.js';
import { phaseKey, describeCell } from '../render/map.js';
import { formatOf, isCompact } from './format.js';
import { loadSettings, saveSettings, seedFrom, sizeFor } from './settings.js';
import { bandeau, jauge, maisons, ordres, boutonFinir, boutonAnnuler, outils, journal, legende, conseil, panneauFin, panneauLecon, outilsLecon, cartonPhase, activeBlock, orderCosts, orderDefs } from './components.js';
import { lessonById, nextLesson, startLesson, advance, instruction, hintCell, isComplete } from '../tutorial/lessons.js';
import { moveFocus, firstFocus, ARROWS, ORDER_KEYS, shortcutFor } from './keyboard.js';
import { titleScreen, newGameScreen, infoScreen, rulesScreen, settingsScreen } from './screens.js';
import { TURN_MS, addEffects, watchHud } from './motion.js';
import { createAudio, soundsFor, clampVolume } from './audio.js';
import { makeSave, saveToStorage, loadFromStorage, clearSave, exportText, exportName, parseImport } from './save.js';

const PLAYER = 1;
const SHOWN_AI = new Set(['prise', 'coupure', 'elimination', 'faillite', 'cascade', 'fin', 'vague', 'phase']);
const SHOWN_YOU = new Set(['refus', 'prise', 'coupure', 'faillite', 'cascade', 'desertion', 'elimination', 'recrue', 'ferme', 'tour', 'fusion', 'bilan', 'fin', 'vague', 'phase', 'assaut', 'village', 'fort']);

/** Ordre armé quand rien n'est choisi : l'assaut en règles « Conseil », aucun sinon. */
const restingOrder = (state) => (isCouncil(state) ? 'assault' : null);

/** Garde, dans le journal, les événements utiles au joueur. */
export function journalLines(events, player = PLAYER) {
  return events
    .filter((e) => {
      const who = e.player ?? e.owner;
      if (e.type === 'refus') return true;
      if (who === undefined) return SHOWN_AI.has(e.type);
      return who === player ? SHOWN_YOU.has(e.type) : SHOWN_AI.has(e.type);
    })
    .map((e) => ({ type: e.type, text: e.type === 'coupure' ? `${e.text.replace(/^Coupure : /, '')}!`.replace(/\.!$/, ' !') : e.text }));
}

export function startApp(root, env = {}) {
  const win = env.window ?? window;
  let storage = env.storage ?? null;
  try {
    storage ??= win.localStorage;
  } catch {
    /* stockage interdit par le navigateur : on joue sans sauvegarde */
  }
  let settings = loadSettings(storage);
  let screen = 'title';
  let g = null; // partie en cours
  let map = null;
  const audio = createAudio(win);
  audio.setVolume(settings.volume);
  audio.setMusic(settings.music);

  // Le système (« réduire les animations ») l'emporte sur le réglage du jeu.
  const calm = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const motionOn = () => !settings.reducedMotion && !calm?.matches;
  const applyMotion = (el) => { el.dataset.motion = motionOn() ? 'normal' : 'reduced'; };
  let timer = null; // tour adverse en cours d'affichage

  const applyChrome = (el) => {
    applyMotion(el);
    el.dataset.format = formatOf(win.innerWidth, win.innerHeight);
  };

  function showScreen(name, message = '') {
    flushOrders();
    screen = name;
    map = null;
    applyMotion(root);
    delete root.dataset.phase;
    if (name === 'title') root.innerHTML = titleScreen({ canResume: Boolean(loadFromStorage(storage)), settings });
    else if (name === 'partie') root.innerHTML = newGameScreen(settings);
    else if (name === 'info') root.innerHTML = infoScreen();
    else if (name === 'rules') root.innerHTML = rulesScreen();
    else if (name === 'settings') root.innerHTML = settingsScreen(settings, message);
  }

  function mount() {
    screen = 'game';
    root.innerHTML =
      `<div class="game" id="game"><div class="map-wrap"><div class="map-host" id="map"></div><div data-region="phase"></div><div data-region="fin"></div></div>` +
      `<aside class="side"><header class="bandeau" data-region="bandeau"></header><div data-region="maisons"></div>` +
      `<div data-region="jauge"></div><p class="conseil" data-region="conseil"></p><div class="ordres" data-region="ordres"></div>` +
      `<div data-region="finir"></div><div class="sr" role="status" aria-live="polite" data-region="annonce"></div>` +
      `<div class="journal" data-region="journal"></div><div data-region="outils"></div><div data-region="legende"></div></aside></div>`;
    map = createMapView(root.querySelector('#map'));
    draw();
  }

  /** Champs communs à une partie neuve ou reprise ; `open` fait surgir les îles au premier dessin. */
  const fresh = () => ({ selected: null, activeCell: null, kbd: false, history: [], say: '', ended: null, playing: null, fx: { open: true } });

  function newGame() {
    flushOrders();
    const [nc, nl] = sizeFor(settings, formatOf(win.innerWidth, win.innerHeight));
    g = {
      state: createGame({ nc, nl, seed: seedFrom(settings), rules: settings.rules, players: settings.players, mode: settings.mode }),
      level: settings.level,
      ...fresh(),
      log: [{ type: 'vague', text: 'Vague 1 sur 22 : à vous de jouer.' }],
    };
    g.armed = restingOrder(g.state);
    g.focus = firstFocus(g.state, PLAYER);
    saveNow();
    mount();
    showPhase();
  }

  /** Leçon : carte fixe, adversaire immobile, rien n'est sauvegardé (la partie en cours reste intacte). */
  function newLesson(id) {
    const lesson = lessonById(id);
    if (!lesson) return;
    flushOrders();
    if (!settings.lessonSeen) {
      settings = { ...settings, lessonSeen: true };
      saveSettings(settings, storage);
    }
    g = { state: lesson.start(), level: settings.level, ...fresh(), lesson: startLesson(id), signals: [], log: [{ type: 'vague', text: `Leçon ${id} : ${lesson.title}.` }] };
    g.armed = null;
    g.focus = firstFocus(g.state, PLAYER);
    g.say = instruction(g.lesson);
    mount();
  }

  /** Note ce que le joueur vient de faire, pour la leçon en cours. */
  const note = (signal) => { if (g?.lesson) g.signals.push(signal); };

  /** Fait avancer la leçon ; une nouvelle consigne est aussi annoncée aux lecteurs d'écran. */
  function processLesson() {
    if (!g?.lesson) return;
    let changed = false;
    for (const signal of g.signals) {
      const r = advance(g.lesson, signal);
      g.lesson = r.progress;
      changed ||= r.changed;
    }
    g.signals = [];
    if (!changed || isComplete(g.lesson)) return;
    g.armed = restingOrder(g.state); // nouvelle consigne : l'ordre armé pour la précédente est retiré
    g.say = [g.say, instruction(g.lesson)].filter(Boolean).join(' ');
  }

  /** Reprend une partie (stockage ou fichier importé). */
  function loadGame(save) {
    flushOrders();
    g = {
      state: save.state,
      level: save.level ?? settings.level,
      ...fresh(),
      armed: restingOrder(save.state),
      focus: firstFocus(save.state, PLAYER),
      log: save.journal ?? [],
    };
    saveNow();
    mount();
  }

  function saveNow() {
    if (g?.lesson) return; // une leçon ne remplace jamais la sauvegarde
    if (g && !g.state.over && !g.ended) saveToStorage(makeSave(g, settings), storage);
    else clearSave(storage);
  }

  function exportGame() {
    flushOrders(); // un export se reprend à votre tour
    if (g.state.over || g.ended) return draw(); // finie pendant les tours adverses : plus rien à reprendre
    const save = makeSave(g, settings);
    const url = win.URL.createObjectURL(new win.Blob([exportText(save)], { type: 'application/json' }));
    const a = win.document.createElement('a');
    a.href = url;
    a.download = exportName(save);
    a.click();
    win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
    g.say = 'Partie exportée.';
    draw();
  }

  async function importFile(file) {
    const r = parseImport(await file.text());
    if (r.ok) loadGame(r.save);
    else {
      showScreen('settings', r.error);
      root.querySelector('[data-action="import"]').focus(); // le message est juste dessous
    }
  }

  const region = (name) => root.querySelector(`[data-region="${name}"]`);

  /** Remet le focus sur le bouton ou la case que le dessin vient de recréer. */
  function restoreFocus(d) {
    if (d?.cell) root.querySelector(`[data-cell="${d.cell}"]`)?.focus({ preventScroll: true });
    else if (d?.action) root.querySelector(`[data-action="${d.action}"]${d.order ? `[data-order="${d.order}"]` : ''}`)?.focus({ preventScroll: true });
  }

  function showPhase() {
    if (motionOn()) region('phase').innerHTML = cartonPhase(g.state);
  }

  function draw() {
    if (screen !== 'game' || !g) return;
    const { state, fx } = g;
    g.fx = {};
    const focused = win.document?.activeElement?.dataset;
    const markHud = watchHud(root);
    const phaseBefore = root.dataset.phase;
    const game = root.querySelector('#game');
    applyChrome(game);
    game.dataset.phase = phaseKey(state.wave);
    root.dataset.phase = game.dataset.phase;
    audio.setPhase(game.dataset.phase);
    const format = game.dataset.format;
    const motion = motionOn();
    const active = activeBlock(state, PLAYER, g.activeCell);
    const mine = state.current === PLAYER && !g.ended && !state.over;
    let targets;
    if (mine && isCouncil(state)) targets = councilTargets(state, PLAYER, g.armed);
    else if (mine && g.selected != null) targets = computeTargets(state, PLAYER, g.selected);
    region('bandeau').innerHTML = bandeau(state);
    region('maisons').innerHTML = maisons(state, format, g.playing);
    region('jauge').innerHTML = jauge(state, active);
    region('conseil').textContent = g.lesson ? instruction(g.lesson) : conseil(state, { tutorial: settings.tutorial, armed: g.armed, selected: g.selected, compact: isCompact(format) });
    region('ordres').innerHTML = ordres(state, active, g.armed, format);
    region('finir').innerHTML = boutonFinir(state, g.playing) + boutonAnnuler(g.history.length > 0 && mine);
    region('annonce').textContent = g.say;
    region('journal').innerHTML = journal(g.log, format);
    region('outils').innerHTML = g.lesson ? outilsLecon(g.lesson.id) : outils(calm?.matches ? null : motion, !state.over && !g.ended);
    region('legende').innerHTML = legende(format, state);
    // La carte est dessinée en dernier : elle mesure la place laissée par le reste de l'écran.
    map.update(state, {
      selected: g.selected ?? undefined, armed: g.armed, focus: g.focus, targets, perspective: PLAYER,
      hint: g.lesson && !g.ended ? hintCell(g.lesson, { state, selected: g.selected, armed: g.armed }) ?? undefined : undefined,
      fx: motion ? fx : { still: true },
      spin: motion && !state.over && !g.ended ? (g.playing ? 'fast' : 'slow') : null,
    });
    if (motion) markHud();
    if (phaseBefore && phaseBefore !== root.dataset.phase && !fx.still) showPhase();
    restoreFocus(focused);
    if (g.kbd && !state.over && !g.ended) root.querySelector(`[data-cell="${g.focus}"]`)?.focus({ preventScroll: true });
    const over = state.over ?? g.ended;
    const wasOpen = region('fin').firstChild !== null;
    if (over?.reason === 'lecon') region('fin').innerHTML = panneauLecon(lessonById(g.lesson.id), nextLesson(g.lesson.id), !wasOpen);
    else region('fin').innerHTML = over ? panneauFin(state, over.reason, over.winner, !wasOpen) : '';
    if (over && !wasOpen) region('fin').querySelector('button')?.focus();
  }

  const pushLog = (events) => {
    g.fx = addEffects(g.fx, events);
    soundsFor(events, PLAYER).forEach((n) => audio.play(n));
    g.log = [...journalLines(events).reverse(), ...g.log].slice(0, 30);
  };

  /** Joue une action du joueur ; la mémorise pour l'annulation si elle réussit. */
  function play(action) {
    const before = g.state;
    const r = apply(g.state, PLAYER, action);
    note({ type: 'action', action, ok: r.ok, events: r.events, state: before });
    if (r.ok) {
      g.history.push({ state: g.state, activeCell: g.activeCell });
      if (action.type === 'move') g.fx.move = { from: action.from, to: action.to, rank: g.state.cells[action.from].unit.rank };
      g.state = r.state;
    }
    pushLog(r.events);
    if (r.ok) saveNow();
    return r;
  }

  function select(i) {
    g.selected = i;
    g.armed = null;
    g.activeCell = i;
    const n = computeTargets(g.state, PLAYER, i);
    g.say = `${UNIT_NAMES[g.state.cells[i].unit.rank]} choisi, ${n.own.size + n.enemy.size} cases possibles dont ${n.enemy.size} à prendre.`;
    note({ type: 'select', cell: i });
  }

  function onCell(i) {
    const { state } = g;
    g.focus = i;
    g.say = '';
    if (state.over || g.ended || state.current !== PLAYER) return;
    const c = state.cells[i];
    if (isCouncil(state)) {
      onCouncilCell(i);
      draw();
      return;
    }
    const ownUnit = c.owner === PLAYER && c.unit;
    if (g.armed && !(ownUnit && g.armed !== 'recruit')) {
      const r = play({ type: g.armed, cell: i });
      if (r.ok) g.activeCell = i; // la jauge suit le bloc qui vient de payer
      g.say = r.ok ? r.events.at(-1)?.text ?? '' : r.reason;
    } else if (g.selected != null && g.selected !== i) {
      const move = { type: 'move', from: g.selected, to: i };
      if (analyse(state, PLAYER, move).ok) {
        const r = play(move);
        g.say = r.events[0]?.text ?? '';
        g.selected = null;
      } else if (ownUnit) select(i);
      else {
        const refus = apply(state, PLAYER, move);
        g.say = refus.reason;
        pushLog(refus.events);
        note({ type: 'action', action: move, ok: false, events: refus.events, state });
      }
    } else if (g.selected === i) {
      g.selected = null;
      g.say = 'Unité relâchée.';
    } else if (ownUnit) select(i);
    else if (c.owner === PLAYER) {
      g.activeCell = i;
      g.say = 'Bloc choisi pour la jauge.';
    }
    processLesson();
    draw();
  }

  /** Règles « Conseil » : toucher une case exécute l'ordre armé. */
  function onCouncilCell(i) {
    const own = g.state.cells[i].owner === PLAYER;
    if (g.armed === 'assault' && own) {
      g.say = describeCell(g.state, i);
      return;
    }
    const r = play({ type: g.armed, cell: i });
    g.say = r.ok ? r.events.at(-1).text : r.reason;
  }

  function arm(order) {
    if (!g || g.state.over || g.state.current !== PLAYER) return;
    g.armed = g.armed === order ? restingOrder(g.state) : order;
    g.selected = null;
    const cost = orderCosts(g.state, PLAYER, activeBlock(g.state, PLAYER, g.activeCell))[order];
    g.say = g.armed ? `Ordre armé : ${orderDefs(g.state).find((o) => o.id === g.armed).name}, ${cost} pièce${cost > 1 ? 's' : ''}. Touchez une case.` : 'Ordre retiré.';
    draw();
  }

  function undo() {
    if (!g || !g.history.length || g.state.current !== PLAYER || g.state.over) return;
    const last = g.history.pop();
    g.state = last.state;
    g.activeCell = last.activeCell;
    g.selected = null;
    g.armed = restingOrder(g.state);
    g.say = 'Dernière action annulée.';
    g.fx = { still: true }; // un retour en arrière ne se rejoue pas à l'envers
    g.log = [{ type: 'annule', text: 'Dernière action annulée.' }, ...g.log];
    saveNow();
    draw();
  }

  function cancel() {
    if (!g) return;
    if (g.armed !== restingOrder(g.state) || g.selected != null) {
      g.armed = restingOrder(g.state);
      g.selected = null;
      g.say = 'Annulé.';
      draw();
    }
  }

  const othersLeft = () => !g.state.over && g.state.current !== PLAYER && !g.state.eliminated[PLAYER];

  function playOrder() {
    g.playing = g.state.current;
    const r = playTurn(g.state, { level: g.level ?? settings.level });
    g.state = r.state;
    pushLog(r.events);
  }

  function closeWave() {
    if (!g.state.over && g.state.eliminated[PLAYER]) {
      g.ended = { reason: 'chute', winner: ranking(g.state)[0].owner };
    }
    g.fx.turn = true;
    saveNow();
  }

  /** Joue un ordre adverse, le montre TURN_MS, puis passe au suivant. Votre tour reprend dès que le dernier a joué. */
  function nextOrder() {
    timer = null;
    if (othersLeft()) {
      playOrder();
      if (!othersLeft()) closeWave();
      timer = win.setTimeout(nextOrder, TURN_MS);
    } else g.playing = null;
    draw();
  }

  /** Termine d'un coup les tours adverses encore à montrer. */
  function flushOrders() {
    win.clearTimeout(timer);
    const pending = timer !== null;
    timer = null;
    if (!pending) return;
    if (othersLeft()) {
      while (othersLeft()) playOrder();
      closeWave();
    }
    g.playing = null;
  }

  function finishWave() {
    if (!g || g.state.over || g.ended) return;
    if (g.lesson) return finishLessonWave();
    const skip = g.state.current !== PLAYER;
    flushOrders();
    if (!skip) {
      g.selected = null;
      g.armed = restingOrder(g.state);
      g.history = [];
      g.say = '';
      const r = endTurn(g.state);
      g.state = r.state;
      pushLog(r.events);
      if (motionOn() && othersLeft()) return nextOrder();
      while (othersLeft()) playOrder();
      g.playing = null;
      closeWave();
    }
    draw();
  }

  /** En leçon, « Finir la vague » clôt la leçon une fois la consigne suivie ; l'adversaire ne joue pas. */
  function finishLessonWave() {
    note({ type: 'finish' });
    processLesson();
    if (isComplete(g.lesson)) {
      g.selected = null;
      g.ended = { reason: 'lecon' };
      g.say = `Leçon ${g.lesson.id} réussie.`;
    } else g.say = `Pas encore. ${instruction(g.lesson)}`;
    draw();
  }

  /** Coupe ou relance les animations, depuis la partie. */
  function toggleMotion() {
    settings = { ...settings, reducedMotion: !settings.reducedMotion };
    saveSettings(settings, storage);
    flushOrders();
    region('phase').innerHTML = '';
    applyMotion(root);
    draw();
  }

  root.addEventListener('click', (e) => {
    const cellEl = e.target.closest('[data-cell]');
    if (cellEl && screen === 'game') return onCell(Number(cellEl.dataset.cell));
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action } = btn.dataset;
    if (action === 'new-game') newGame();
    else if (action === 'resume') {
      const save = loadFromStorage(storage);
      if (save) loadGame(save);
    } else if (action === 'export') exportGame();
    else if (action === 'import') root.querySelector('[data-import]')?.click();
    else if (action === 'screen') {
      showScreen(btn.dataset.screen);
      root.querySelector('h1').focus(); // sinon le focus se perd avec le bouton remplacé
    }
    else if (action === 'lesson') newLesson(Number(btn.dataset.lesson));
    else if (action === 'finish') finishWave();
    else if (action === 'arm') arm(btn.dataset.order);
    else if (action === 'undo') undo();
    else if (action === 'motion') toggleMotion();
  });
  root.addEventListener('animationend', (e) => { if (e.target.matches('.carton')) e.target.remove(); });
  calm?.addEventListener('change', () => { applyMotion(root); draw(); });
  win.addEventListener('pagehide', () => { if (timer !== null) { flushOrders(); draw(); } }); // fermer pendant un tour adverse ne perd pas votre vague

  root.addEventListener('pointerdown', () => { if (g) g.kbd = false; audio.unlock(); }, true);
  // Sur le document : les raccourcis marchent même quand aucun élément du jeu n'a le focus.
  win.document.addEventListener('keydown', (e) => {
    audio.unlock();
    if (screen !== 'game' || !g || e.target.closest('input, select, textarea')) return;
    const cellEl = e.target.closest('[data-cell]');
    if (cellEl && ARROWS.includes(e.key)) {
      e.preventDefault();
      g.focus = moveFocus(g.state, Number(cellEl.dataset.cell), e.key);
      g.kbd = true;
      draw();
      return;
    }
    if (cellEl && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      g.kbd = true;
      onCell(Number(cellEl.dataset.cell));
      return;
    }
    if (g.state.over || g.ended) return;
    const sc = shortcutFor(e);
    if (!sc) return;
    e.preventDefault();
    if (e.target.closest('button') && e.key === 'Escape') g.kbd = true;
    if (sc.action === 'arm') arm(ORDER_KEYS[g.state.rules][sc.index]);
    else if (sc.action === 'finish') finishWave();
    else if (sc.action === 'undo') undo();
    else if (sc.action === 'cancel') cancel();
  });

  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-import]') && e.target.files[0]) return importFile(e.target.files[0]);
    const start = e.target.closest('[data-form="partie"]');
    if (start) {
      const data = new FormData(start);
      settings = {
        ...settings,
        rules: data.get('rules'),
        mode: data.get('mode'),
        players: Number(data.get('players')),
        level: data.get('level'),
        seed: String(data.get('seed') ?? '').replace(/\D/g, ''),
        size: data.get('size'),
      };
      saveSettings(settings, storage);
      return;
    }
    const form = e.target.closest('[data-form="settings"]');
    if (!form) return;
    const data = new FormData(form);
    settings = {
      ...settings,
      reducedMotion: data.get('reducedMotion') === 'on',
      tutorial: data.get('tutorial') === 'on',
      volume: clampVolume(data.get('volume')),
      music: data.get('music') === 'on',
    };
    audio.setVolume(settings.volume);
    audio.setMusic(settings.music);
    form.querySelector('output').textContent = settings.volume;
    saveSettings(settings, storage);
    applyMotion(root);
  });

  // Entrée dans le champ de la graine lance la partie, sans recharger la page.
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.matches('[data-form="partie"]')) newGame();
  });

  // Un seul redessin par image.
  let resizing = false;
  win.addEventListener('resize', () => {
    if (resizing) return;
    resizing = true;
    win.requestAnimationFrame(() => {
      resizing = false;
      draw();
    });
  });
  showScreen('title');
  return { get game() { return g; }, newGame, newLesson, showScreen, onCell, undo, arm, finishWave };
}
