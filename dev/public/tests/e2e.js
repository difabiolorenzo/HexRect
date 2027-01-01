// Parcours de bout en bout dans un vrai navigateur, aux cinq formats. Sans bibliothèque.
// Résultat : #out (texte) et window.__e2e = { done, passed, failed, results }.
const FORMATS = {
  portrait: [390, 844], paysage: [844, 390], pliable: [884, 800], tablette: [1180, 820], ordinateur: [1440, 900],
};
const LOG_LINES = { portrait: 1, paysage: 1, pliable: 4, tablette: 2, ordinateur: 7 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];

async function until(fn, what, ms = 4000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const v = fn();
    if (v) return v;
    await wait(25);
  }
  throw new Error(`Délai dépassé : ${what}`);
}

const ordersBottom = (doc) => Math.max(...[...doc.querySelectorAll('.ordre')].map((el) => el.getBoundingClientRect().bottom));
/** Les trois ordres sont dans l'écran, et le bloc « Finir », collé en bas du panneau, ne les couvre pas. */
const ordersInView = (doc, h) => doc.querySelectorAll('.ordre').length === 3
  && ordersBottom(doc) <= Math.min(h, doc.querySelector('[data-region="finir"]').getBoundingClientRect().top) + 1;

async function parcours(name, [w, h]) {
  const checks = [];
  const check = (label, ok, detail = '') => checks.push({ label, ok: Boolean(ok), detail: ok ? '' : String(detail) });
  const frame = document.createElement('iframe');
  frame.style.width = `${w}px`;
  frame.style.height = `${h}px`;
  document.body.append(frame);
  try {
    frame.src = '../../../index.html';
    await new Promise((r) => (frame.onload = r));
    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    const $ = (s) => doc.querySelector(s);
    const key = (k, target = doc.activeElement) => // là où le navigateur l'enverrait
      target.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

    check('écran titre sans choix de partie', $('h1.title-xl') && !$('select'));
    $('[data-screen="settings"]').click();
    check('réglages : focus sur le titre', doc.activeElement === $('h1'), doc.activeElement?.tagName);
    check('réglages : pas de défilement horizontal', doc.scrollingElement.scrollWidth <= w + 1, doc.scrollingElement.scrollWidth);
    const files = new win.DataTransfer();
    files.items.add(new win.File(['x'], 'x.json'));
    $('[data-import]').files = files.files;
    $('[data-import]').dispatchEvent(new win.Event('change', { bubbles: true }));
    await until(() => $('[role="alert"]')?.textContent, 'refus du fichier');
    check('import refusé : message dans les réglages, focus sur le bouton', doc.activeElement?.dataset.action === 'import', doc.activeElement?.tagName);
    $('[data-screen="title"]').click();
    const info = $('.bouton-info').getBoundingClientRect();
    check('bouton « i » ≥ 48 px, dans le coin, sans rien couvrir', info.width >= 47.5 && info.height >= 47.5 && info.right <= w
      && [...doc.querySelectorAll('h1, .menu button, .embleme img')].every((el) => { const r = el.getBoundingClientRect(); return !r.width || r.right <= info.left || r.top >= info.bottom || el.tagName === 'H1'; }), JSON.stringify(info));
    $('.bouton-info').click();
    check('informations : règles et clavier, focus sur le titre', $('[data-screen="rules"]') && /Clavier/.test($('.ecran').textContent) && doc.activeElement === $('h1'));
    $('[data-screen="rules"]').click();
    $('[data-screen="info"]').click();
    check('règles : retour aux informations', $('[data-screen="rules"]'));
    $('[data-screen="title"]').click();
    $('[data-screen="partie"]').click();
    check('nouvelle partie : six choix', doc.querySelectorAll('[data-form="partie"] [name]').length === 6);
    check('nouvelle partie : pas de défilement horizontal', doc.scrollingElement.scrollWidth <= w + 1, doc.scrollingElement.scrollWidth);
    const low = [...doc.querySelectorAll('button, select, input')].filter((el) => el.getBoundingClientRect().height < 47.5);
    check('nouvelle partie : champs et boutons ≥ 48 px', low.length === 0, low.map((el) => el.name || el.textContent).join('; '));
    check('Lancer la partie visible sans défiler', $('[data-action="new-game"]').getBoundingClientRect().bottom <= h + 1, $('[data-action="new-game"]').getBoundingClientRect().bottom);
    const seed = $('[name="seed"]');
    seed.value = '12a';
    seed.dispatchEvent(new win.Event('change', { bubbles: true }));
    $('[data-screen="title"]').click();
    $('[data-screen="partie"]').click();
    check('choix gardés après Retour', $('[name="seed"]').value === '12', $('[name="seed"]').value);
    $('[name="seed"]').value = '7';
    $('[name="seed"]').dispatchEvent(new win.Event('change', { bubbles: true }));
    $('[data-form="partie"]').requestSubmit(); // Entrée dans un champ
    await until(() => $('#game'), 'partie lancée');
    const game = $('#game');
    check(`format ${name}`, game.dataset.format === name, game.dataset.format);
    check('thème de la phase 1', game.dataset.phase === 'nigredo', game.dataset.phase);

    // Carte : îles de 48 px au moins, rien qui déborde.
    await until(() => doc.querySelectorAll('.island').length > 0, 'îles');
    // Le dessus fait 56 des 60 unités de large d'une île.
    const tile = [...doc.querySelectorAll('.island .face')][0].getBoundingClientRect();
    check('île ≥ 48 px de large', tile.width * (60 / 56) >= 47.5, `${(tile.width * (60 / 56)).toFixed(1)} px`);
    const se = doc.scrollingElement;
    check('pas de défilement horizontal', se.scrollWidth <= w + 1, `${se.scrollWidth} > ${w}`);

    // Cibles tactiles de 48 px au minimum.
    const small = [...doc.querySelectorAll('button, select, input:not(.sr)')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => [el, el.getBoundingClientRect()])
      .filter(([, r]) => r.width > 0 && (r.height < 47.5 || r.width < 47.5));
    check('boutons et champs ≥ 48 px', small.length === 0, small.map(([el, r]) => `${el.textContent.trim().slice(0, 20)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`).join('; '));

    // Les trois ordres et le bouton principal sont visibles sans défiler.
    const finir = $('[data-action="finish"]');
    check('bouton Finir la vague présent', finir);
    check('ordres visibles sans défiler', ordersInView(doc, h), ordersBottom(doc));
    check('Finir la vague visible sans défiler', finir.getBoundingClientRect().bottom <= h + 1, finir.getBoundingClientRect().bottom);

    // Accessibilité : étiquettes, focus itinérant, filigrane masqué.
    const islands = [...doc.querySelectorAll('.island')];
    check('chaque île a un libellé', islands.every((g) => g.getAttribute('aria-label')?.startsWith('Case ')));
    check('une seule île dans l\'ordre de tabulation', islands.filter((g) => g.getAttribute('tabindex') === '0').length === 1);
    check('filigrane aria-hidden', $('.watermark')?.getAttribute('aria-hidden') === 'true');
    check('journal en aria-live', $('.journal-liste')?.getAttribute('aria-live') === 'polite');
    check('frise masquée aux lecteurs d\'écran', $('.frieze')?.getAttribute('aria-hidden') === 'true');

    // Clavier : flèches, Entrée sur une unité, Échap.
    const start = $('.island[tabindex="0"]');
    start.focus();
    key('ArrowRight', start);
    await wait(30);
    check('flèche droite déplace le focus', doc.activeElement?.dataset.cell !== start.dataset.cell);
    const unit = [...doc.querySelectorAll('.island')].find((g) => g.classList.contains('o1') && g.querySelector('.rank'));
    unit.focus();
    key('Enter', unit);
    await wait(30);
    check('unité choisie : cibles pointillées', doc.querySelectorAll('.target-own, .target-enemy').length > 0);
    check('annonce du lecteur d\'écran', $('[data-region="annonce"]').textContent.includes('choisi'));
    key('Escape');
    await wait(30);
    check('Échap relâche l\'unité', doc.querySelectorAll('.target-own, .target-enemy').length === 0);

    // Ordre au clavier, annulation, fin de vague. Sans focus dans le jeu, les raccourcis marchent aussi.
    doc.activeElement.blur();
    key('1');
    check('raccourci 1 arme la Recrue', $('[data-order="recruit"]').getAttribute('aria-pressed') === 'true');
    key('1');
    check('second appui désarme', $('[data-order="recruit"]').getAttribute('aria-pressed') === 'false');
    const lines = doc.querySelectorAll('.journal-liste li').length;
    check(`journal : au plus ${LOG_LINES[name]} ligne(s)`, lines <= LOG_LINES[name], lines);
    const t0 = performance.now();
    $('[data-action="finish"]').click();
    await until(() => $('.wave').textContent.includes('Vague 2/'), 'vague 2');
    const ms = performance.now() - t0;
    check('vague 2 atteinte, tours des IA joués', true);
    check('fin de vague (3 IA) en moins de 1,5 s', ms < 1500, `${ms.toFixed(0)} ms`);
    check('sauvegarde automatique à la fin de la vague', JSON.parse(win.localStorage.getItem('hexrect.save') ?? '{}').state?.wave === 2);

    // Performance du dessin : cent re-rendus de la carte.
    const first = doc.querySelectorAll('.island:not(.ofree)')[0];
    const p0 = performance.now();
    for (let k = 0; k < 20; k++) first.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    const per = (performance.now() - p0) / 20;
    check('re-rendu de la carte < 40 ms', per < 40, `${per.toFixed(1)} ms`);

    // Navigation : menu → reprendre.
    $('[data-action="screen"][data-screen="title"]').click();
    await until(() => $('[data-action="resume"]') && !$('[data-action="resume"]').disabled, 'Reprendre actif');
    $('[data-action="resume"]').click();
    await until(() => $('.wave')?.textContent.includes('Vague 2/'), 'partie reprise');
    check('reprise de la partie', true);
  } catch (err) {
    check('parcours complet', false, err.message);
  } finally {
    frame.remove();
  }
  return { name, w, h, checks };
}

/** Animations actives : tours adverses montrés un par un, menu ouvert pendant un tour adverse, bouton « Animations ». */
async function mouvement() {
  const [name, [w, h]] = ['animations', FORMATS.ordinateur];
  const checks = [];
  const check = (label, ok, detail = '') => checks.push({ label, ok: Boolean(ok), detail: ok ? '' : String(detail) });
  const frame = document.createElement('iframe');
  frame.style.width = `${w}px`;
  frame.style.height = `${h}px`;
  document.body.append(frame);
  try {
    frame.src = '../../../index.html';
    await new Promise((r) => (frame.onload = r));
    const doc = frame.contentDocument;
    const $ = (s) => doc.querySelector(s);
    const savedWave = () => JSON.parse(frame.contentWindow.localStorage.getItem('hexrect.save')).state.wave;
    if (frame.contentWindow.matchMedia('(prefers-reduced-motion: reduce)').matches) return { name: `${name} (ignoré : le système réduit le mouvement)`, w, h, checks };
    $('[data-screen="partie"]').click();
    $('[data-action="new-game"]').click();
    check('carton de la première phase', $('.carton')?.textContent.includes('Phase 1'));
    check('rosace en rotation lente', $('.rosace').getAnimations()[0]?.playbackRate === 1);
    $('[data-action="finish"]').click();
    check('premier adversaire mis en avant', $('.maison.is-playing')?.textContent.includes('Soufre'));
    check('rosace plus rapide', $('.rosace').getAnimations()[0]?.playbackRate > 1);
    await until(() => $('.maison.is-playing')?.textContent.includes('Mercure'), 'deuxième adversaire');
    await until(() => $('.wave').textContent.includes('Vague 2/') && !$('.is-playing'), 'retour à votre tour');
    check('les adversaires jouent l\'un après l\'autre', true);
    $('[data-action="finish"]').click();
    $('[data-action="finish"]').click();
    check('« Passer » termine les tours adverses', $('.wave').textContent.includes('Vague 3/') && !$('.is-playing'), $('.wave').textContent);
    $('[data-action="finish"]').click();
    $('[data-screen="title"]').click();
    check('menu pendant un tour adverse : la vague est finie et sauvegardée', savedWave() === 4, savedWave());
    $('[data-action="resume"]').click();
    $('[data-action="motion"]').click();
    check('bouton Animations : tout s\'arrête', $('#game').dataset.motion === 'reduced' && doc.getAnimations().length === 0, doc.getAnimations().length);
  } catch (err) {
    check('parcours complet', false, err.message);
  } finally {
    frame.remove();
  }
  return { name, w, h, checks };
}

/** Règles « Conseil » : raccourcis, tour gardé en passant par le menu, carte qui ne colle pas à la souris, victoire en plein tour. */
async function conseil() {
  const [name, [w, h]] = ['conseil', FORMATS.ordinateur];
  const checks = [];
  const check = (label, ok, detail = '') => checks.push({ label, ok: Boolean(ok), detail: ok ? '' : String(detail) });
  const frame = document.createElement('iframe');
  frame.style.width = `${w}px`;
  frame.style.height = `${h}px`;
  document.body.append(frame);
  try {
    frame.src = '../../../index.html';
    await new Promise((r) => (frame.onload = r));
    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    const $ = (s) => doc.querySelector(s);
    const click = (el) => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    const viaMenu = () => { $('[data-screen="title"]').click(); $('[data-action="resume"]').click(); };
    const purse = () => $('.caisse').textContent;
    const stored = () => JSON.parse(win.localStorage.getItem('hexrect.save'));

    $('[data-screen="partie"]').click();
    $('[data-action="new-game"]').click();
    doc.activeElement.dispatchEvent(new win.KeyboardEvent('keydown', { key: '2', bubbles: true, cancelable: true }));
    check('raccourci 2 dès le lancement', $('[data-order="village"]').getAttribute('aria-pressed') === 'true');
    $('[data-order="assault"]').click();

    const cell = [...doc.querySelectorAll('.island')].find((g) => g.querySelector('.target-enemy')).dataset.cell;
    const before = purse();
    click($(`[data-cell="${cell}"]`));
    const after = purse();
    check('case libre prise, assaut payé', $(`[data-cell="${cell}"]`).classList.contains('o1') && after !== before, after);
    viaMenu();
    check('menu puis reprendre : le tour en cours est gardé', $(`[data-cell="${cell}"]`).classList.contains('o1') && purse() === after, purse());

    const host = $('#map');
    const pointer = (type, x, buttons) => host.dispatchEvent(new win.PointerEvent(type, { pointerId: 1, clientX: x, clientY: 300, buttons, bubbles: true }));
    const box = () => $('svg.map').getAttribute('viewBox');
    for (let k = 0; k < 4; k++) host.dispatchEvent(new win.WheelEvent('wheel', { deltaY: -100, clientX: 400, clientY: 300, bubbles: true, cancelable: true }));
    const still = box();
    pointer('pointerdown', 400, 1);
    pointer('pointermove', 350, 1);
    const dragged = box();
    pointer('pointermove', 250, 0); // bouton relâché hors de la carte : aucun pointerup reçu
    check('glisser déplace la carte, survoler non', dragged !== still && box() === dragged, `${still} | ${dragged} | ${box()}`);

    // Dernier adversaire réduit à la case voisine : deux assauts terminent la partie.
    const save = stored();
    const { cells, nc } = save.state;
    for (const c of cells) if (c.owner === 2) c.owner = 0;
    const last = cells.findIndex((c, i) => !c.hole && c.owner === 0 && i % nc > 0 && cells[i - 1].owner === 1);
    cells[last].owner = 2;
    save.state.purse[1] = 20;
    $('[data-screen="title"]').click();
    win.localStorage.setItem('hexrect.save', JSON.stringify(save));
    $('[data-action="resume"]').click();
    for (let k = 0; k < 2; k++) click($(`[data-cell="${last}"]`));
    check('victoire en plein tour', $('.panneau')?.textContent.includes('Victoire'));
    check('partie finie : « Nouvelle partie » mène aux choix', $('.panneau [data-screen="partie"]'));
    check('partie finie : plus de sauvegarde, export inactif', stored() === null && $('[data-action="export"]').disabled);
    $('[data-screen="title"]').click();
    check('partie finie : Reprendre inactif', $('[data-action="resume"]').disabled);
  } catch (err) {
    check('parcours complet', false, err.message);
  } finally {
    frame.remove();
  }
  return { name, w, h, checks };
}

/** Initiation, leçon 1 : écran titre, consigne, case marquée, refus, prise, fin ; la sauvegarde n'est pas touchée. */
async function initiation(name, [w, h]) {
  const checks = [];
  const check = (label, ok, detail = '') => checks.push({ label, ok: Boolean(ok), detail: ok ? '' : String(detail) });
  const frame = document.createElement('iframe');
  frame.style.width = `${w}px`;
  frame.style.height = `${h}px`;
  document.body.append(frame);
  try {
    frame.src = '../../../index.html';
    await new Promise((r) => (frame.onload = r));
    const doc = frame.contentDocument;
    const $ = (s) => doc.querySelector(s);
    const tap = async (i) => { doc.querySelector(`[data-cell="${i}"]`).dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true })); await wait(30); };
    const hint = () => doc.querySelector('.lesson-hint')?.closest('[data-cell]')?.dataset.cell;
    const save = frame.contentWindow.localStorage.getItem('hexrect.save');
    check('Initiation en tête du menu', $('.menu button')?.dataset.action === 'lesson', $('.menu button')?.textContent);
    $('[data-action="lesson"]').click();
    await until(() => $('#game'), 'leçon lancée');
    check('consigne affichée', /^Étape 1 sur 5\./.test($('[data-region="conseil"]').textContent), $('[data-region="conseil"]').textContent);
    check('Apprenti marqué', hint() === '7', hint());
    check('pastille prête sur l\'Apprenti', $('[data-cell="7"] .unit-ready'));
    const finir = $('[data-action="finish"]').getBoundingClientRect();
    check('Finir la vague visible', finir.bottom <= h + 1, finir.bottom);
    check('ordres visibles sans défiler', ordersInView(doc, h), ordersBottom(doc));
    await tap(7);
    check('étape 2 : case de destination marquée', hint() === '14', hint());
    check('consigne annoncée', /Étape 2 sur 5/.test($('[data-region="annonce"]').textContent), $('[data-region="annonce"]').textContent);
    await tap(14);
    await tap(14);
    check('étape 3 : case ennemie marquée', hint() === '15', hint());
    await tap(15);
    check('refus au journal avec le chiffre', /défense 1,8/.test($('[data-region="journal"]').textContent), $('[data-region="journal"]').textContent);
    check('étape 4 : case libre marquée', hint() === '8', hint());
    await tap(8);
    check('case prise', $('[data-cell="8"]').classList.contains('o1'));
    check('pastille éteinte après l\'attaque', !$('[data-cell="8"] .unit-ready'));
    $('[data-action="finish"]').click();
    await until(() => $('[data-region="fin"] .panneau'), 'panneau de fin de leçon');
    check('leçon réussie', /Leçon 1 réussie/.test($('[data-region="fin"]').textContent));
    check('focus sur le panneau', doc.activeElement?.closest('.panneau'));
    check('sauvegarde intacte', frame.contentWindow.localStorage.getItem('hexrect.save') === save);

    // Leçon 2, depuis le panneau : recrue, fusion, prise de la case gardée par la tour.
    $('[data-region="fin"] [data-lesson="2"]').click();
    await wait(30);
    check('leçon 2 lancée', /^Étape 1 sur 4\./.test($('[data-region="conseil"]').textContent), $('[data-region="conseil"]').textContent);
    const conseil = $('[data-region="conseil"]');
    const box = conseil.getBoundingClientRect();
    check('consigne entière à l\'écran', box.bottom <= h + 1 && conseil.scrollHeight <= conseil.clientHeight + 1, `${box.bottom.toFixed(0)} / ${h}`);
    $('[data-action="arm"][data-order="recruit"]').click();
    await wait(30);
    check('leçon 2 : case de la recrue marquée', hint() === '14', hint());
    await tap(14);
    check('leçon 2 : Apprenti marqué pour la fusion', hint() === '7', hint());
    await tap(7);
    await tap(14);
    check('fusion en Adepte', $('[data-cell="14"] .rank')?.textContent === '2', $('[data-cell="14"] .rank')?.textContent);
    await tap(14);
    check('leçon 2 : case gardée par la tour marquée', hint() === '15', hint());
    await tap(15);
    check('case de la tour prise', $('[data-cell="15"]').classList.contains('o1'));
    $('[data-action="finish"]').click();
    await until(() => /Leçon 2 réussie/.test($('[data-region="fin"]')?.textContent), 'fin de la leçon 2');
    check('leçon 2 réussie', true);
    $('[data-region="fin"] [data-screen="title"]').click();
    check('Initiation reléguée après la première ouverture', $('.menu button')?.dataset.screen === 'partie', $('.menu button')?.textContent);
  } catch (err) {
    check('initiation complète', false, err.message);
  } finally {
    frame.remove();
  }
  return { name: `initiation ${name}`, w, h, checks };
}

/** Petit téléphone en paysage, six équipes : les ordres restent visibles dans les deux règles, au repos comme avec un ordre armé. */
async function petitPaysage(rules) {
  const [name, [w, h]] = [`paysage étroit ${rules}`, [667, 320]];
  const checks = [];
  const check = (label, ok, detail = '') => checks.push({ label, ok: Boolean(ok), detail: ok ? '' : String(detail) });
  const frame = document.createElement('iframe');
  frame.style.width = `${w}px`;
  frame.style.height = `${h}px`;
  document.body.append(frame);
  try {
    frame.src = '../../../index.html';
    await new Promise((r) => (frame.onload = r));
    const doc = frame.contentDocument;
    doc.querySelector('[data-screen="partie"]').click();
    doc.querySelector('[data-action="new-game"]').click();
    check('ordres visibles sans défiler', ordersInView(doc, h), ordersBottom(doc));
    doc.querySelectorAll('.ordre')[1].click();
    check('ordres visibles avec un ordre armé', ordersInView(doc, h), ordersBottom(doc));
  } catch (err) {
    check('parcours complet', false, err.message);
  } finally {
    frame.remove();
  }
  return { name, w, h, checks };
}

(async () => {
  const saved = { settings: localStorage.getItem('hexrect.settings'), save: localStorage.getItem('hexrect.save') };
  localStorage.setItem('hexrect.settings', JSON.stringify({ level: 'normal', seed: '7', size: 'auto', reducedMotion: true, tutorial: true }));
  localStorage.removeItem('hexrect.save');
  for (const [name, size] of Object.entries(FORMATS)) results.push(await parcours(name, size));
  localStorage.setItem('hexrect.settings', JSON.stringify({ level: 'normal', seed: '7', size: 'auto' }));
  results.push(await mouvement());
  for (const [name, size] of [['portrait', FORMATS.portrait], ['paysage', FORMATS.paysage], ['ordinateur', FORMATS.ordinateur], ['paysage étroit', [667, 320]]]) {
    localStorage.setItem('hexrect.settings', JSON.stringify({ level: 'normal', seed: '7', size: 'auto', reducedMotion: true }));
    results.push(await initiation(name, size));
  }
  localStorage.setItem('hexrect.settings', JSON.stringify({ level: 'normal', seed: '7', size: 'auto', reducedMotion: true, rules: 'conseil', players: 2 }));
  results.push(await conseil());
  for (const rules of ['blocs', 'conseil']) {
    localStorage.setItem('hexrect.settings', JSON.stringify({ level: 'normal', seed: '7', size: 'auto', reducedMotion: true, rules, players: 6 }));
    results.push(await petitPaysage(rules));
  }
  for (const [k, v] of Object.entries(saved)) (v === null ? localStorage.removeItem(`hexrect.${k}`) : localStorage.setItem(`hexrect.${k}`, v));
  const failed = results.flatMap((r) => r.checks.filter((c) => !c.ok).map((c) => `${r.name}: ${c.label} (${c.detail})`));
  const passed = results.flatMap((r) => r.checks).filter((c) => c.ok).length;
  document.querySelector('#out').innerHTML =
    results.map((r) => `<b>${r.name}</b> ${r.w}×${r.h} : ${r.checks.filter((c) => c.ok).length}/${r.checks.length}`).join('\n') +
    `\n\n<span class="${failed.length ? 'ko' : 'ok'}">E2E: ${failed.length ? 'ÉCHEC' : 'PASS'} — ${passed} vérifications réussies, ${failed.length} échec(s)</span>\n` +
    failed.map((f) => `  ✖ ${f}`).join('\n');
  console.log(`E2E: ${failed.length ? 'FAIL' : 'PASS'} — ${passed} réussies, ${failed.length} échec(s)\n${failed.join('\n')}\nE2E-FIN`); // lu par dev/public/scripts/e2e.mjs
  window.__e2e = { done: true, passed, failed, results };
})();
