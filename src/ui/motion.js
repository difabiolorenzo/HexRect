// Mouvement : ce qu'il faut animer à chaque dessin. Les animations elles-mêmes sont en CSS (map.css, ui.css).

/** Temps d'affichage d'un ordre adverse, en ms : même valeur que `--dur-turn` (tokens.css). */
export const TURN_MS = 750;

/** Ajoute aux effets en attente ceux des événements du moteur : cases perdues, coupées, entamées, refusées. */
export function addEffects(fx, events) {
  const out = { ...fx, lost: new Set(fx.lost), cut: new Set(fx.cut), hit: new Set(fx.hit) };
  for (const e of events) {
    if (e.type === 'desertion') out.lost.add(e.cell);
    for (const i of e.purged ?? []) out.lost.add(i);
    if (e.type === 'coupure') out.cut.add(e.cell);
    if (e.type === 'assaut') out.hit.add(e.cell);
    if (e.type === 'refus') out.refused = e.action.to ?? e.action.cell;
  }
  return out;
}

const text = (root, s) => root.querySelector(s)?.textContent;
const read = (root) => ({
  wave: text(root, '.wave'),
  cash: text(root, '.caisse'),
  line: text(root, '.journal-liste .recent'),
  gauge: root.querySelector('.rempli')?.style.width,
  armed: root.querySelector(".ordre[aria-pressed='true']")?.dataset.order,
  cells: [...root.querySelectorAll('.maison .cases')].map((el) => el.textContent),
});

/** Relève l'interface avant un dessin ; la fonction rendue marque, après le dessin, ce qui a changé. */
export function watchHud(root) {
  const before = read(root);
  return () => {
    if (before.wave === undefined) return; // premier dessin : rien à comparer
    const after = read(root);
    const mark = (s, cls = 'change') => root.querySelector(s)?.classList.add(cls);
    if (after.wave !== before.wave) mark('.frieze');
    if (after.cash !== before.cash) mark('.caisse');
    if (after.line !== before.line) mark('.journal-liste .recent');
    if (after.armed && after.armed !== before.armed) mark(".ordre[aria-pressed='true']");
    if (after.gauge && before.gauge && after.gauge !== before.gauge) {
      root.querySelector('.rempli').style.setProperty('--de', before.gauge);
      mark('.rempli');
    }
    root.querySelectorAll('.maison .cases').forEach((el, k) => {
      if (el.textContent !== before.cells[k]) el.classList.add('change');
    });
  };
}
