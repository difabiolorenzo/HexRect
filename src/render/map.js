// Rendu SVG de la carte : fonction pure (état, vue) → chaîne de balisage. Aucun accès au DOM.
// Anatomie de l'île : design system, fiche Île (viewBox 60 × 80).
import { blocksOf, linkCells, defenseOf, phaseOf, UNIT_NAMES, isCouncil, resistanceOf, fmt } from '../engine/index.js';
import { PAD, origin, mapSize, FACE, FLANK_PATH, TARGET, LINK } from './geometry.js';
import { defs, use, ORDERS } from './glyphs.js';
import { watermark } from './watermark.js';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const phaseKey = (wave) => phaseOf(wave).key;

/** Nombre de points de défense : un point par cran de force à dépasser (force requise − 1). */
export const defenseDots = (def) => Math.floor(def / 100 + 1e-9);

/** Libellé complet d'une case, lu par les lecteurs d'écran. */
export function describeCell(state, i) {
  const c = state.cells[i];
  const col = (i % state.nc) + 1;
  const row = Math.floor(i / state.nc) + 1;
  const parts = [`Case colonne ${col}, ligne ${row}`];
  parts.push(c.owner ? `ordre ${c.owner} ${ORDERS[c.owner]}` : 'libre');
  if (c.building) parts.push(c.building + (c.building === 'capitale' ? `, caisse ${c.cash}` : ''));
  if (c.unit) parts.push(`${UNIT_NAMES[c.unit.rank]} rang ${c.unit.rank}, ${c.unit.attacked ? 'a déjà attaqué' : 'peut encore attaquer'}`);
  if (isCouncil(state)) parts.push(`résistance ${resistanceOf(state, i)}${c.wear ? ', entamée' : ''}`);
  else if (c.owner) parts.push(`défense ${fmt(defenseOf(state, i))}`);
  return parts.join(', ');
}

function linkSet(state, perspective) {
  const out = new Set();
  if (isCouncil(state)) return out; // pas de blocs, donc pas de liaisons
  for (const owner of state.players) {
    if (owner === perspective || state.eliminated[owner]) continue;
    for (const block of blocksOf(state, owner)) if (block.length >= 2) for (const i of linkCells(state, block)) out.add(i);
  }
  return out;
}

const at = ({ x, y }) => `translate(${+x.toFixed(2)} ${+y.toFixed(2)})`;
// Pièce ou bâtiment : 42 px sur une case de 60, centré au-dessus des points de défense.
const icon = (id, cls) => use(id, 9, 9, 42, cls);
const STAGGER = 45; // ms entre deux cases animées d'un même dessin

/** Une case. `over` reçoit les effets à dessiner au-dessus de toutes les îles (onde, vol, pièce perdue). */
function tile(state, i, view, links, prev, me, over) {
  const c = state.cells[i];
  if (c.hole) return '';
  const { x, y } = origin(state.nc, i);
  const fx = view.fx ?? {};
  const house = c.owner ? `house-${c.owner}` : 'house-free';
  const cls = ['island', c.owner ? `o${c.owner}` : 'ofree'];
  const before = prev?.cells[i];
  const taken = before && before.owner !== c.owner && c.owner;
  const landed = fx.move?.to === i && c.unit; // votre unité vient d'arriver ici
  const lost = before && before.owner === c.owner && ((before.building && !c.building) || (fx.lost?.has(i) && before.unit && !c.unit));
  let anim = '';
  if (taken) anim = 'anim-take';
  else if (before && before.unit && c.unit && c.unit.rank > before.unit.rank) anim = 'anim-merge';
  else if (lost) anim = 'anim-purge';
  else if (fx.cut?.has(i)) anim = 'anim-cut';
  else if (fx.hit?.has(i)) anim = 'anim-hit';
  else if (fx.refused === i) anim = 'anim-refus';
  else if (before && !landed && ((c.building && !before.building) || (c.unit && !before.unit))) anim = 'anim-build';
  else if (fx.open) anim = 'anim-open';
  if (anim) cls.push(anim);
  let delay = 0;
  if (anim === 'anim-open') delay = Math.round(Math.hypot(x - fx.open.x, y - fx.open.y) * 0.9);
  else if (landed && anim) delay = 240; // l'effet part quand l'unité se pose
  else if (anim) delay = Math.min(over.count++, 10) * STAGGER;
  const selected = view.selected === i;
  if (selected) cls.push('is-selected');
  const isOwnTarget = view.targets?.own.has(i);
  const isEnemyTarget = view.targets?.enemy.has(i);
  const mine = c.owner && c.owner === me;
  const ready = mine && c.unit && !c.unit.attacked;
  const hinted = view.hint === i; // case désignée par la consigne d'une leçon
  const label = describeCell(state, i) + (links.has(i) ? ', liaison' : '') + (selected ? ', sélectionnée' : '') +
    (isEnemyTarget ? ', cible à prendre' : isOwnTarget ? ', action possible' : '') + (hinted ? ', case de la consigne' : '');

  let g = `<g class="${cls.join(' ')}" data-cell="${i}" transform="${at({ x, y })}" role="button" aria-label="${esc(label)}" tabindex="${view.focus === i ? 0 : -1}"${delay ? ` style="--d:${delay}ms"` : ''}>`;
  if (anim) g += '<g class="corps">';
  g += `<path class="${house}-rock" d="${FLANK_PATH}"/>`;
  g += `<path class="face ${house}${selected ? ' selected-ring' : ''}" d="${FACE}"/>`;
  if (taken) g += `<path class="face ${before.owner ? `house-${before.owner}` : 'house-free'} ancien" d="${FACE}"/>`;
  if (isOwnTarget || isEnemyTarget) g += `<path class="${isEnemyTarget ? 'target-enemy' : 'target-own'}" d="${TARGET}" style="--d:${targetDelay(state, view, x, y)}ms"/>`;
  if (hinted) g += `<path class="lesson-hint-ground" d="${FACE}"/><path class="lesson-hint" d="${FACE}"/>`; // sous l'icône, pour ne pas couvrir le rang
  if (landed && anim !== 'anim-merge') g += '<g class="arrive">';
  if (c.unit) {
    const glyph = icon(`unit-${c.unit.rank}`, mine && c.unit.attacked ? 'glyph glyph-spent' : 'glyph');
    // À votre tour, une unité prête sautille ; `--p` décale les unités entre elles.
    g += ready && state.current === me && !state.over ? `<g class="pret" style="--p:${(i * 370) % 2400}ms">${glyph}</g>` : glyph;
    // Médaillons sombres : le bâtiment occupé en bas à gauche, le rang en bas à droite.
    if (c.building) g += `<circle class="badge" cx="13" cy="44" r="8.5"/>${use(c.building, 6.5, 37.5, 13, 'glyph glyph-small')}`;
    g += `<circle class="badge" cx="47" cy="44" r="8.5"/><text class="rank" x="47" y="49" text-anchor="middle">${c.unit.rank}</text>`;
  } else if (c.building) {
    g += icon(c.building);
  }
  if (landed && anim !== 'anim-merge') g += '</g>';
  if (c.owner || isCouncil(state)) {
    const nb = isCouncil(state) ? resistanceOf(state, i) : defenseDots(defenseOf(state, i));
    if (nb > 0) {
      const step = Math.min(9, 36 / (nb - 1)); // resserrés s'ils sont nombreux
      const x0 = 30 - ((nb - 1) * step) / 2;
      g += `<path class="defense-dots" d="${Array.from({ length: nb }, (_, k) => `M${+(x0 + k * step).toFixed(2)} 56h.01`).join('')}"/>`;
    }
  }
  if (links.has(i)) g += `<path class="link-diamond" d="${LINK}"${c.unit && c.building ? ' transform="translate(0 -17)"' : ''}/>`; // remonté si le médaillon du bâtiment occupe sa place
  if (ready) g += `<g class="unit-ready"><circle class="unit-ready-ground" cx="47" cy="16" r="7"/><circle class="unit-ready-dot" cx="47" cy="16" r="2.6"/></g>`;
  if (view.focus === i) g += `<path class="focus-ring" d="${FACE}"/>`;
  if (anim) g += '</g>';

  const effect = (body, d = delay) => over.push(`<g class="island ${cls[1]}" transform="${at({ x, y })}" style="--d:${d}ms">${body}</g>`);
  if (anim === 'anim-take' || anim === 'anim-merge' || anim === 'anim-cut') effect(`<path class="onde" d="${FACE}"/>`);
  if (lost) effect(`<g class="perdu">${icon(before.unit && !c.unit ? `unit-${before.unit.rank}` : before.building)}</g>`);
  if (landed) {
    const from = origin(state.nc, fx.move.from);
    effect(`<g class="vol" style="--dx:${+(from.x - x).toFixed(2)}px;--dy:${+(from.y - y).toFixed(2)}px"><circle class="${house} vol-fond" cx="30" cy="30" r="26"/>${icon(`unit-${fx.move.rank}`)}</g>`, 0);
  }
  return g + '</g>';
}

/** Les cibles s'allument, puis respirent, en s'éloignant de l'unité choisie. */
function targetDelay(state, view, x, y) {
  if (view.selected == null) return 0;
  const from = origin(state.nc, view.selected);
  return Math.min(320, Math.round(Math.hypot(x - from.x, y - from.y) * 0.8));
}

/**
 * @param state  état du moteur
 * @param view   { selected?: indice, focus?: indice (tabindex 0), hint?: case de la consigne d'une leçon, targets?: {own:Set, enemy:Set}, perspective?: ordre du joueur (1 par défaut), fx?: effets }
 *               fx = { move?: {from, to, rank}, lost?, cut?, hit?: Set, refused?: indice, open?: bool, turn?: bool, reveal?: bool } (voir src/ui/motion.js)
 * @param prev   état précédent (facultatif) pour marquer les cases animées (prise, fusion, construction, purge)
 * Le balisage est toujours celui de l'état final : les classes ne s'animent que sous [data-motion='normal'].
 */
export function renderMap(state, view = {}, prev = null) {
  const { width, height } = mapSize(state.nc, state.nl);
  const me = view.perspective ?? 1;
  const links = linkSet(state, me);
  const over = Object.assign([], { count: 0 });
  const fx = { ...view.fx, open: view.fx?.open && { x: width / 2, y: height / 2 } };
  const tiles = state.cells.map((_, i) => tile(state, i, { ...view, fx }, links, prev, me, over)).join('');
  const W = width + 2 * PAD;
  const H = height + 2 * PAD;
  const old = prev && phaseKey(prev.wave) !== phaseKey(state.wave) ? phaseKey(prev.wave) : null;
  const vb = `${-PAD} ${-PAD} ${W} ${H}`;
  return (
    `<svg class="map" xmlns="http://www.w3.org/2000/svg" data-phase="${phaseKey(state.wave)}" viewBox="${vb}" role="group" aria-label="Carte de ${state.nc} sur ${state.nl} cases">` +
    `<defs>${defs()}<clipPath id="map-clip"><rect x="${-PAD}" y="${-PAD}" width="${W}" height="${H}" rx="14"/></clipPath></defs>` +
    `<rect class="map-bg" x="${-PAD}" y="${-PAD}" width="${W}" height="${H}" rx="14"/>` +
    (old ? `<rect class="map-bg phase-sortante" data-phase="${old}" x="${-PAD}" y="${-PAD}" width="${W}" height="${H}" rx="14"/>` : '') +
    watermark(-PAD, -PAD, W, H) +
    `<rect class="map-edge" x="${-PAD + 2}" y="${-PAD + 2}" width="${W - 4}" height="${H - 4}" rx="12"/>` +
    `<g class="tiles${fx.turn ? ' a-vous' : ''}${fx.reveal ? ' revele' : ''}">${tiles}</g>` +
    `<g class="effets" aria-hidden="true">${over.join('')}</g></svg>`
  );
}
