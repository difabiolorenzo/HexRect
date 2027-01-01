// Composants du HUD d'après le design system : fonctions pures (données → chaîne HTML), sans accès au DOM.
import {
  blocksOf, blockFrom, blockStats, upkeepOf, multipliers, farmCost, towerCost, phaseOf,
  RECRUIT_COST, CASH_CAP, LAST_WAVE, CASCADE_TURNS, ranking, modeOf,
  isCouncil, councilCosts, incomeOf,
} from '../engine/index.js';
import { GLYPHS, ORDERS } from '../render/glyphs.js';
import { esc, phaseKey } from '../render/map.js';
import { LOG_LINES, isCompact, hasLegend, housesInRow } from './format.js';

const signed = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}`;
export const icon = (id, cls = 'icon') =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${GLYPHS[id]}</svg>`;

/** Écart à la normale : « entretien +20 % », « défense normale ». */
const effect = (name, pct, normal) => `${name} ${pct === 100 ? normal : `${signed(pct - 100)} %`}`;
export const phasePhrase = (phase) => `${effect('Entretien', phase.upkeep, 'normal')}, ${effect('défense', phase.defense, 'normale')}.`;

/** Bloc actif pour la jauge : celui de la case choisie, sinon le plus grand bloc du joueur. */
export function activeBlock(state, player, hint) {
  let block = null;
  if (hint != null && state.cells[hint]?.owner === player) block = blockFrom(state, hint);
  if (!block || block.length < 2) {
    block = blocksOf(state, player).filter((b) => b.length >= 2).sort((a, b) => b.length - a.length)[0] ?? null;
  }
  if (!block) return null;
  const st = blockStats(state, block);
  const capIdx = block.find((i) => state.cells[i].building === 'capitale');
  const due = upkeepOf(st.base, multipliers(state).upkeep);
  return { block, size: st.size, cash: capIdx === undefined ? 0 : state.cells[capIdx].cash, income: st.income, due, net: st.income - due };
}

export function bandeau(state) {
  const phase = phaseOf(state.wave);
  const cells = Array.from({ length: LAST_WAVE }, (_, k) => {
    const w = k + 1;
    return `<li class="f f-${phaseKey(w)}${w === state.wave ? ' is-current' : ''}${w > state.wave ? ' is-future' : ''}"></li>`;
  }).join('');
  const cascade = state.cascade > 0 ? ` · cascade ${state.cascade}/${CASCADE_TURNS}` : '';
  return (
    `<div class="titre"><h1 class="title-xl">HexRect</h1></div>` +
    `<div class="vague"><span class="wave">Vague ${state.wave}/${LAST_WAVE}${cascade}</span>` +
    `${isCouncil(state) ? '' : `<span class="badge" data-phase="${phase.key}">${phase.name}</span>`}</div>` +
    `<ol class="frieze" aria-hidden="true">${cells}</ol>` +
    `<p class="phrase">${esc(isCouncil(state) ? 'Une seule bourse pour attaquer et bâtir.' : phasePhrase(phase))}</p>`
  );
}

/** Règles « Conseil » : la bourse remplace la jauge d'entretien. */
function bourse(state, player = 1) {
  const purse = state.purse[player];
  const income = incomeOf(state, player);
  return (
    `<div class="jauge jauge-ok" role="img" aria-label="Bourse : ${purse} pièces. Revenu : ${income} par vague.">` +
    `<div class="jauge-texte"><span class="caisse">Bourse ${purse}</span><span class="solde">+${income}/vague</span></div></div>`
  );
}

export function jauge(state, active) {
  if (isCouncil(state)) return bourse(state);
  if (!active) return `<div class="jauge jauge-vide" role="img" aria-label="Aucun bloc avec capitale"><span>Aucun bloc avec capitale</span></div>`;
  const ratio = active.income ? active.due / active.income : active.due ? 2 : 0;
  const pct = Math.round(ratio * 100);
  const level = ratio < 0.8 ? 'ok' : ratio <= 1 ? 'warn' : 'danger';
  const width = Math.min(100, Math.round((ratio / 1.2) * 100));
  const label = `Caisse du bloc : ${active.cash} sur ${CASH_CAP} pièces. Revenu ${active.income}, entretien ${active.due} (${pct} % du revenu). Solde ${signed(active.net)} par tour.`;
  return (
    `<div class="jauge jauge-${level}" role="img" aria-label="${esc(label)}">` +
    `<div class="jauge-texte"><span class="caisse">Caisse ${active.cash}/${CASH_CAP}</span><span class="solde">${signed(active.net)}/tour${active.net < 0 ? ' · déficit' : ''}</span></div>` +
    `<div class="rail"><div class="rempli" style="width:${width}%"></div></div></div>`
  );
}

/** `playing` : ordre adverse en train de jouer, mis en avant. */
export function maisons(state, format, playing = null) {
  const counts = Array(state.players.length + 1).fill(0);
  for (const c of state.cells) if (!c.hole && c.owner) counts[c.owner]++;
  const items = state.players.map((p) => {
    const out = state.eliminated[p];
    return (
      `<li class="maison${out ? ' is-out' : ''}${p === playing ? ' is-playing' : ''}">` +
      `<span class="pastille o${p}">${icon(`seal-${p}`)}</span>` +
      `<span class="nom">${ORDERS[p]}</span><span class="cases">${counts[p]}</span>` +
      `<span class="sr">${out ? ', éliminé' : ''} ${counts[p]} cases</span></li>`
    );
  }).join('');
  return `<ul class="maisons ${housesInRow(format) ? 'en-ligne' : 'en-colonne'}" aria-label="Les ordres et leurs cases">${items}</ul>`;
}

const ORDER_DEFS = [
  { id: 'recruit', glyph: 'recrue', name: 'Recrue', verb: 'Recruter', desc: 'Un Apprenti, ou +1 rang sur une unité.' },
  { id: 'farm', glyph: 'ferme', name: 'Ferme', verb: 'Bâtir une ferme', desc: '+4 pièces, sans entretien.' },
  { id: 'tower', glyph: 'tour', name: 'Tour', verb: 'Bâtir une tour', desc: 'Défense 2 autour, entretien 1.' },
];

const COUNCIL_DEFS = [
  { id: 'assault', glyph: 'assaut', name: 'Assaut', verb: 'Lancer un assaut', desc: '−1 résistance ; +1 pièce tous les 4 assauts.' },
  { id: 'village', glyph: 'village', name: 'Village', verb: 'Bâtir un village', desc: '+2 pièces par vague.' },
  { id: 'fort', glyph: 'fort', name: 'Fort', verb: 'Bâtir un fort', desc: '+2 de résistance sur la case.' },
];
export const orderDefs = (state) => (isCouncil(state) ? COUNCIL_DEFS : ORDER_DEFS);

export function orderCosts(state, player, active) {
  if (isCouncil(state)) return councilCosts(state);
  return {
    recruit: RECRUIT_COST,
    farm: farmCost(state, player),
    tower: active ? towerCost(state, active.block) : 15,
  };
}

export function ordres(state, active, armed, format, player = 1) {
  const costs = orderCosts(state, player, active);
  const cash = isCouncil(state) ? state.purse[player] : active?.cash ?? 0;
  const compact = isCompact(format);
  return orderDefs(state).map((o, k) => {
    const cost = costs[o.id];
    const ok = cash >= cost;
    const label = `${o.verb}, ${cost} pièce${cost > 1 ? 's' : ''}. ${o.desc}${ok ? '' : ' Trop cher.'}`;
    return (
      `<button type="button" class="ordre${ok ? '' : ' trop-cher'}" data-action="arm" data-order="${o.id}" aria-pressed="${armed === o.id}" aria-keyshortcuts="${k + 1}" aria-label="${esc(label)}" title="${esc(o.desc)}">` +
      `${icon(o.glyph, 'icon icon-lg')}<span class="ordre-texte"><span class="ordre-nom">${o.name}</span>` +
      `${compact ? '' : `<span class="ordre-desc">${esc(o.desc)}</span>`}</span>` +
      `<span class="prix">${cost}${ok ? '' : '<small>trop cher</small>'}</span></button>`
    );
  }).join('');
}

/** Pendant les tours adverses, le bouton dit qui joue et permet de passer la suite. */
export const boutonFinir = (state, playing = null) =>
  playing && state.current !== 1 && !state.over
    ? `<button type="button" class="finir attente" data-action="finish" aria-keyshortcuts="F">${ORDERS[playing]} joue… Passer</button>`
    : `<button type="button" class="finir" data-action="finish" aria-keyshortcuts="F"${state.over ? ' disabled' : ''}>${state.wave === LAST_WAVE ? `Clore la vague ${LAST_WAVE}` : 'Finir la vague'}</button>`;

export const boutonAnnuler = (canUndo) =>
  `<button type="button" class="secondaire annuler" data-action="undo" aria-keyshortcuts="Z"${canUndo ? '' : ' disabled'}>Annuler la dernière action</button>`;

/** `motion` : true ou false selon le réglage ; null si le système demande déjà moins de mouvement (rien à régler ici). `canExport` : partie en cours. */
export const outils = (motion = null, canExport = true) =>
  `<div class="outils"><button type="button" class="secondaire" data-action="export"${canExport ? '' : ' disabled'}>Exporter la partie</button>` +
  `<button type="button" class="secondaire" data-action="screen" data-screen="title">Menu</button>` +
  `${motion === null ? '' : `<button type="button" class="secondaire" data-action="motion">Animations : ${motion ? 'oui' : 'non'}</button>`}</div>`;

/** Outils pendant une leçon : recommencer ou revenir au menu (pas d'export ni de sauvegarde). */
export const outilsLecon = (id) =>
  `<div class="outils"><button type="button" class="secondaire" data-action="lesson" data-lesson="${id}">Recommencer la leçon</button>` +
  `<button type="button" class="secondaire" data-action="screen" data-screen="title">Quitter</button></div>`;

/** Fin d'une leçon : ce qu'il faut retenir, puis la leçon suivante (ou une partie), recommencer, ou le menu. `opening` : comme `panneauFin`. */
export function panneauLecon(lesson, next = null, opening = false) {
  const title = `Leçon ${lesson.id} réussie`;
  const go = next
    ? `<button type="button" class="finir inverse" data-action="lesson" data-lesson="${next.id}">Leçon ${next.id} : ${esc(next.title)}</button>`
    : `<button type="button" class="finir inverse" data-action="screen" data-screen="partie">Jouer une partie</button>`;
  return (
    `<div class="voile${opening ? ' entre' : ''}"><div class="panneau" role="dialog" aria-modal="true" aria-label="${esc(title)}">` +
    `<h2 class="title-panel">${esc(title)}</h2><p>${esc(lesson.title)}. ${esc(lesson.retenir)}</p>` + go +
    `<button type="button" class="secondaire" data-action="lesson" data-lesson="${lesson.id}">Recommencer</button>` +
    `<button type="button" class="secondaire" data-action="screen" data-screen="title">Menu</button></div></div>`
  );
}

/** Carton de changement de phase, posé un instant sur la carte. Décoratif : le bandeau et le journal disent la même chose. Rien en règles « Conseil », où les phases n'ont pas d'effet. */
export const cartonPhase = (state) => {
  if (isCouncil(state)) return '';
  const phase = phaseOf(state.wave);
  return `<div class="carton" aria-hidden="true"><span class="carton-nom">${phase.name}</span><span class="carton-phrase">${esc(phasePhrase(phase))}</span></div>`;
};

export function journal(lines, format) {
  const n = LOG_LINES[format];
  const items = lines.slice(0, n).map((l, k) => `<li class="${k === 0 ? 'recent' : 'ancien'}">${esc(l.text)}</li>`).join('');
  return `<ol class="journal-liste" aria-live="polite" aria-label="Journal">${items}</ol>`;
}

export function legende(format, state) {
  if (!hasLegend(format)) return '';
  if (state && isCouncil(state)) {
    return (
      `<ul class="legende" aria-label="Légende">` +
      `<li><span class="lg lg-own"></span>Case où bâtir</li>` +
      `<li><span class="lg lg-enemy"></span>Case à attaquer</li>` +
      `<li><span class="lg-points" aria-hidden="true">••</span>Résistance : un point par assaut à payer</li></ul>`
    );
  }
  return (
    `<ul class="legende" aria-label="Légende">` +
    `<li><span class="lg lg-own"></span>Case possible : déplacement ou fusion</li>` +
    `<li><span class="lg lg-enemy"></span>Case à prendre ; le nombre est la défense à dépasser</li>` +
    `<li><span class="lg lg-link"></span>Liaison ennemie : la prendre coupe le bloc</li></ul>`
  );
}

export function conseil(state, ui) {
  // En compact les boutons n'ont pas de description : elle s'affiche quand l'ordre est armé.
  const resting = isCouncil(state) && ui.armed === 'assault'; // toujours armé : pas besoin de l'expliquer sans cesse
  const armed = ui.compact && !resting && !state.over && orderDefs(state).find((o) => o.id === ui.armed);
  if (armed) return `${armed.name} : ${armed.desc} Touchez une case.`;
  if (!ui.tutorial || state.wave > 3 || state.over) return '';
  if (isCouncil(state)) {
    if (ui.armed === 'village') return 'Touchez une de vos cases vides. Un village reste debout si la case est prise : gardez-le loin du front.';
    if (ui.armed === 'fort') return 'Touchez une de vos cases vides, de préférence face à un adversaire.';
    if (state.wave === 1) return 'Touchez une case en pointillé pour l’attaquer. Les points sous une case sont les assauts qu’il faut pour la prendre.';
    if (state.wave === 2) return 'Chaque série de 4 assauts dans le même tour renchérit le suivant. Bâtissez avec le reste.';
    return 'Un assaut entame la case pour de bon : vous pourrez la finir à la vague suivante.';
  }
  if (ui.armed) return "Touchez une case vide de votre bloc pour bâtir. Touchez de nouveau l'ordre pour le retirer.";
  if (ui.selected != null) return 'Violet, trait plein : déplacement ou fusion. Rouge, pointillé : case à prendre ; le nombre est la défense à dépasser.';
  if (state.wave === 1 && modeOf(state) === 'repartition') return 'Chaque groupe de cases a sa propre caisse. Armez Recrue, touchez une de vos cases, puis prenez une case voisine pour relier vos groupes.';
  if (state.wave === 1) return "Touchez une de vos unités (le chiffre est son rang), puis une case voisine de votre bloc. Finissez la vague quand vous avez joué.";
  if (state.wave === 2) return 'La caisse paie l\'entretien à chaque vague. Quand la jauge passe à l\'orange, bâtissez une ferme.';
  return 'Les losanges dorés sont des liaisons ennemies : les prendre coupe un bloc en deux.';
}

const END_REASONS = {
  'cascade terminée': 'La cascade s’achève : les ordres en faillite passent derrière, puis le plus de cases l’emporte.',
  'dernière vague terminée': 'La vague 22 s’achève : le plus de cases l’emporte.',
  'dernier ordre en vie': 'Il ne reste qu’un ordre en vie.',
  'chute': 'Votre capitale est tombée.',
};

/** `opening` : vrai au premier affichage, pour ne jouer l'entrée qu'une fois. */
export function panneauFin(state, reason, winner, opening = false) {
  const rows = ranking(state);
  const you = winner === 1;
  const title = you ? 'Victoire' : `L’ordre du ${ORDERS[winner]} l’emporte`;
  const list = rows.map((r, k) => (
    `<li class="${r.owner === 1 ? 'vous' : ''}"><span class="place">${k + 1}</span><span class="pastille o${r.owner}">${icon(`seal-${r.owner}`)}</span>` +
    `<span class="nom">${ORDERS[r.owner]}</span><span class="sort">${!r.alive ? 'tombe' : r.solvent === false ? 'en faillite' : 'survit'}</span><span class="cases">${r.cells}</span></li>`
  )).join('');
  return (
    `<div class="voile${opening ? ' entre' : ''}"><div class="panneau" role="dialog" aria-modal="true" aria-label="${esc(title)}">` +
    `<h2 class="title-panel">${esc(title)}</h2><p>${esc(reason === 'chute' && isCouncil(state) ? 'Vous n’avez plus aucune case.' : END_REASONS[reason] ?? reason)}</p>` +
    `<ol class="classement">${list}</ol>` +
    `<button type="button" class="finir inverse" data-action="screen" data-screen="partie">Nouvelle partie</button></div></div>`
  );
}
