import { blockFrom, regroup } from './blocks.js';
import { neighbors } from './hex.js';
import { blockStats, farmCost, towerCost, towerLimit } from './economy.js';
import { checkEnd, endTurn, multipliers } from './cycle.js';
import { clone } from './state.js';
import { event, fmt } from './log.js';
import {
  RECRUIT_COST, MAX_RANK, TOWER_DEFENSE, CAPITAL_DEFENSE, UNIT_NAMES,
} from './constants.js';

export { endTurn };

/** Défense d'une case en pourcentage (×100) : max sur la case et ses voisines alliées, × coefficient de vague. */
export function defenseOf(state, i) {
  const owner = state.cells[i].owner;
  if (!owner) return 0;
  let best = 0;
  for (const k of [i, ...neighbors(state, i)]) {
    const c = state.cells[k];
    if (c.hole || c.owner !== owner) continue;
    let v = c.unit ? c.unit.rank : 0;
    if (c.building === 'capitale') v = Math.max(v, CAPITAL_DEFENSE);
    if (c.building === 'tour') v = Math.max(v, TOWER_DEFENSE);
    best = Math.max(best, v);
  }
  return best * multipliers(state).defense;
}

const no = (reason) => ({ ok: false, reason });
const capitalCell = (state, block) => state.cells[block.find((i) => state.cells[i].building === 'capitale')];

function common(state, player, cell) {
  if (state.over) return no('La partie est terminée.');
  if (state.eliminated[player]) return no(`L'ordre ${player} est éliminé.`);
  if (state.current !== player) return no(`Ce n'est pas le tour de l'ordre ${player} (tour de l'ordre ${state.current}).`);
  const c = state.cells[cell];
  if (!c || c.hole) return no('Case inexistante (trou).');
  return null;
}

/** Valide une action : renvoie `{ ok: true, ... }` ou `{ ok: false, reason }` (règle et chiffre). */
export function analyse(state, player, action) {
  if (action.type === 'move') return analyseMove(state, player, action);
  const bad = common(state, player, action.cell);
  if (bad) return bad;
  const c = state.cells[action.cell];
  if (c.owner !== player) return no(`La case ${action.cell} n'appartient pas à l'ordre ${player}.`);
  const block = blockFrom(state, action.cell);
  const st = blockStats(state, block);
  if (!st.hasCapital) return no(`Bloc de ${st.size} case(s) sans capitale (2 cases minimum) : aucune caisse.`);
  const cash = capitalCell(state, block).cash;

  if (action.type === 'recruit') {
    if (c.building) return no(`Case occupée par un bâtiment (${c.building}) : on ne recrute que sur une case sans bâtiment.`);
    if (c.unit && c.unit.rank >= MAX_RANK) return no(`Rang maximum atteint (${MAX_RANK}) : renfort impossible.`);
    if (cash < RECRUIT_COST) return no(`Recrue : ${RECRUIT_COST} pièces, caisse du bloc ${cash}.`);
    return { ok: true, cost: RECRUIT_COST, block };
  }
  if (c.building || c.unit) return no('Case occupée : il faut une case vide.');
  if (action.type === 'farm') {
    const touches = neighbors(state, action.cell).some((n) => state.cells[n].owner === player && ['capitale', 'ferme'].includes(state.cells[n].building));
    if (!touches) return no('Une ferme doit toucher la capitale ou une autre ferme.');
    const cost = farmCost(state, player);
    if (cash < cost) return no(`Ferme : ${cost} pièces (12 + 4 par ferme déjà construite), caisse du bloc ${cash}.`);
    return { ok: true, cost, block };
  }
  if (action.type === 'tower') {
    if (st.towers + 1 > towerLimit(block)) return no(`Tour : au plus 1 par tranche de 4 cases (bloc de ${st.size} cases, ${st.towers} tour(s), limite ${towerLimit(block)}).`);
    if (neighbors(state, action.cell).some((n) => state.cells[n].building === 'tour')) return no('Jamais deux tours adjacentes.');
    const cost = towerCost(state, block);
    if (cash < cost) return no(`Tour : ${cost} pièces (15 + 5 par tour du bloc), caisse du bloc ${cash}.`);
    return { ok: true, cost, block };
  }
  return no(`Action inconnue : ${action.type}.`);
}

function analyseMove(state, player, { from, to }) {
  const bad = common(state, player, from) || common(state, player, to);
  if (bad) return bad;
  const a = state.cells[from];
  const b = state.cells[to];
  if (a.owner !== player || !a.unit) return no(`Aucune unité de l'ordre ${player} sur la case ${from}.`);
  if (from === to) return no('Départ et arrivée identiques.');
  if (a.unit.attacked) return no('Cette unité a déjà attaqué ce tour (une attaque par tour).');
  const block = blockFrom(state, from);
  if (b.owner === player) {
    if (!block.includes(to)) return no('Déplacement libre seulement à l\'intérieur du bloc.');
    if (b.building) return no(`Case occupée par un bâtiment (${b.building}).`);
    if (b.unit) {
      const sum = a.unit.rank + b.unit.rank;
      if (sum > MAX_RANK) return no(`Fusion impossible : rang ${a.unit.rank} + ${b.unit.rank} = ${sum} > ${MAX_RANK} (rang maximum).`);
      return { ok: true, kind: 'fusion', rank: sum };
    }
    return { ok: true, kind: 'move' };
  }
  if (!block.some((k) => neighbors(state, k).includes(to))) return no('La cible doit toucher le bloc de l\'unité.');
  const def = defenseOf(state, to);
  if (a.unit.rank * 100 <= def) {
    return no(`Force ${a.unit.rank} ≤ défense ${fmt(def)} : la prise exige une force strictement supérieure.`);
  }
  return { ok: true, kind: 'attack', defense: def };
}

/** Applique une action valide et renvoie le nouvel état (l'ancien n'est jamais modifié). */
export function apply(state0, player, action) {
  const check = analyse(state0, player, action);
  if (!check.ok) {
    const ev = event(state0, 'refus', check.reason, { player, action });
    return { ok: false, reason: check.reason, state: state0, events: [ev] };
  }
  const state = clone(state0);
  const events = [];
  const cells = state.cells;
  if (action.type === 'move') {
    const a = cells[action.from];
    const b = cells[action.to];
    const unit = a.unit;
    if (check.kind === 'fusion') {
      b.unit = { rank: check.rank, attacked: unit.attacked || b.unit.attacked };
      a.unit = null;
      events.push(event(state, 'fusion', `Fusion en case ${action.to} : rang ${unit.rank} + ${cells[action.to].unit.rank - unit.rank} = ${check.rank} (maximum ${MAX_RANK}).`, { player }));
    } else if (check.kind === 'move') {
      b.unit = unit;
      a.unit = null;
      events.push(event(state, 'deplacement', `Déplacement libre de la case ${action.from} à ${action.to} dans le bloc.`, { player }));
    } else {
      const victim = b.owner;
      a.unit = null;
      b.owner = player;
      b.building = null;
      b.farmOrder = 0;
      b.cash = 0;
      b.unit = { rank: unit.rank, attacked: true };
      events.push(event(state, 'prise', `${UNIT_NAMES[unit.rank]} (force ${unit.rank}) prend la case ${action.to}${victim ? ` de l'ordre ${victim}` : ' libre'} : défense ${fmt(check.defense)} < ${unit.rank}.`, { player, victim, cell: action.to }));
    }
  } else {
    const cap = capitalCell(state, check.block);
    cap.cash -= check.cost;
    const c = cells[action.cell];
    if (action.type === 'recruit') {
      c.unit = c.unit ? { rank: c.unit.rank + 1, attacked: c.unit.attacked } : { rank: 1, attacked: false };
      events.push(event(state, 'recrue', `Recrue : −${RECRUIT_COST} pièces (caisse ${cap.cash + check.cost} → ${cap.cash}), rang ${c.unit.rank} en case ${action.cell}.`, { player }));
    } else if (action.type === 'farm') {
      c.building = 'ferme';
      c.farmOrder = ++state.farmSeq[player];
      events.push(event(state, 'ferme', `Ferme n°${c.farmOrder} : −${check.cost} pièces (12 + 4 par ferme existante), +4 de revenu par tour.`, { player }));
    } else {
      c.building = 'tour';
      events.push(event(state, 'tour', `Tour : −${check.cost} pièces (15 + 5 par tour du bloc), défense ${TOWER_DEFENSE} sur la case et ses voisines.`, { player }));
    }
  }
  const before = events.length;
  regroup(state, events);
  for (const e of events.slice(before)) if (e.type === 'coupure') e.text = `Coupure : ${e.text}`;
  checkEnd(state, events);
  return { ok: true, state, events };
}
