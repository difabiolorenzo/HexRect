// IA : décide les actions d'un ordre à partir de l'état (déterministe : l'aléa vient de `state.rng`).
import {
  analyse, apply, endTurn, blocksOf, blockFrom, blockStats, capitalOf, linkCells, neighbors,
  upkeepOf, multipliers, defenseOf, createRng, clone, modeOf, isCouncil, UNIT_UPKEEP, RECRUIT_COST,
} from '../engine/index.js';
import { LEVELS, DEFAULT_LEVEL } from './levels.js';
import { playCouncilTurn } from './conseil.js';

export { LEVELS };

const MAX_STEPS = 200;

const isFront = (state, i, player) =>
  neighbors(state, i).some((n) => !state.cells[n].hole && state.cells[n].owner !== player);
const enemyNeighbors = (state, i, player) =>
  neighbors(state, i).filter((n) => !state.cells[n].hole && state.cells[n].owner !== player).length;
const isEmpty = (c) => !c.building && !c.unit;

/** Cases ennemies ou libres qui touchent le bloc. */
function borderOf(state, block, player) {
  const out = new Set();
  for (const i of block) for (const n of neighbors(state, i)) if (!state.cells[n].hole && state.cells[n].owner !== player) out.add(n);
  return [...out];
}

function targetScore(state, t, unit, level, rng) {
  const c = state.cells[t];
  let s = c.owner ? 10 : 2;
  if (c.building === 'capitale') s += 100;
  else if (c.building === 'ferme') s += 40;
  else if (c.building === 'tour') s += 25;
  if (c.owner && linkCells(state, blockFrom(state, t)).has(t)) s += 30 * level.linkWeight;
  if (c.unit) s += 3 * c.unit.rank;
  s += neighbors(state, t).filter((n) => state.cells[n].owner === state.current).length;
  s -= 0.5 * unit.rank; // à score égal, la plus faible unité capable de prendre
  return s + rng.next() * 0.01;
}

function bestAttack(state, player, level, rng) {
  let best = null;
  for (const block of blocksOf(state, player)) {
    if (block.length < 2) continue;
    const border = borderOf(state, block, player);
    for (const from of block) {
      const u = state.cells[from].unit;
      if (!u || u.attacked) continue;
      for (const to of border) {
        if (!analyse(state, player, { type: 'move', from, to }).ok) continue;
        const score = targetScore(state, to, u, level, rng);
        if (!best || score > best.score) best = { score, action: { type: 'move', from, to } };
      }
    }
  }
  return best?.action ?? null;
}

const cautionOf = (state, level) => (state.wave <= 7 ? level.caution[0] : level.caution[1]);

/** Fusion quand l'entretien le permet et qu'une cible précieuse résiste à toute unité seule. */
function bestMerge(state, player, level) {
  const pct = multipliers(state).upkeep;
  for (const block of blocksOf(state, player)) {
    const st = blockStats(state, block);
    if (!st.hasCapital) continue;
    const cash = state.cells[block.find((i) => state.cells[i].building === 'capitale')].cash;
    const units = block.filter((i) => state.cells[i].unit && !state.cells[i].unit.attacked && !state.cells[i].building);
    if (units.length < 2) continue;
    const maxRank = Math.max(...units.map((i) => state.cells[i].unit.rank));
    const need = Math.min(
      ...borderOf(state, block, player).map((t) => Math.floor(defenseOf(state, t) / 100) + 1),
    );
    if (!Number.isFinite(need) || need > 4 || maxRank >= need) continue;
    let pick = null;
    for (const a of units) for (const b of units) {
      if (a >= b) continue;
      const ra = state.cells[a].unit.rank;
      const rb = state.cells[b].unit.rank;
      const sum = ra + rb;
      if (sum < need || sum > 4) continue;
      if (!analyse(state, player, { type: 'move', from: a, to: b }).ok) continue;
      const base = st.base - UNIT_UPKEEP[ra] - UNIT_UPKEEP[rb] + UNIT_UPKEEP[sum];
      const due = upkeepOf(base, pct);
      if (due * 100 > cautionOf(state, level) * st.income || due > cash + st.income) continue;
      if (!pick || sum < pick.sum) pick = { sum, a, b };
    }
    if (pick) return { type: 'move', from: pick.a, to: pick.b };
  }
  return null;
}

/**
 * Répartition : les petits blocs du départ ne passeraient jamais le seuil de prudence. Une première recrue y est
 * permise si elle peut prendre une case tout de suite et si cette case (+1 de revenu) suffit à payer l'entretien.
 */
const canBurst = (state, player, block, st, after, cash) =>
  modeOf(state) === 'repartition' &&
  !block.some((i) => state.cells[i].unit) &&
  after <= cash - RECRUIT_COST + st.income + 1 &&
  borderOf(state, block, player).some((t) => defenseOf(state, t) < 100);

function bestBuild(state, player, level, spent) {
  const pct = multipliers(state).upkeep;
  for (const block of blocksOf(state, player)) {
    const st = blockStats(state, block);
    if (!st.hasCapital) continue;
    const capIdx = block.find((i) => state.cells[i].building === 'capitale');
    const cash = state.cells[capIdx].cash;
    const empty = block.filter((i) => isEmpty(state.cells[i]));
    const due = upkeepOf(st.base, pct);
    // Ferme : l'entretien pèse trop sur le revenu.
    if (due * 100 > level.farmRatio * st.income) {
      const spots = empty.filter((i) => analyse(state, player, { type: 'farm', cell: i }).ok);
      spots.sort((a, b) => enemyNeighbors(state, a, player) - enemyNeighbors(state, b, player) || a - b);
      if (spots.length) return { type: 'farm', cell: spots[0] };
    }
    // Tour : surtout en phase 2, sur la case la plus exposée.
    if (state.wave >= 8 && state.wave <= 14) {
      const spots = empty.filter((i) => enemyNeighbors(state, i, player) > 0 && analyse(state, player, { type: 'tower', cell: i }).ok);
      spots.sort((a, b) => enemyNeighbors(state, b, player) - enemyNeighbors(state, a, player) || a - b);
      if (spots.length) return { type: 'tower', cell: spots[0] };
    }
    // Recrue : sous le seuil de prudence.
    if ((spent.get(capIdx) ?? 0) < level.maxRecruits && cash >= RECRUIT_COST) {
      const after = upkeepOf(st.base + UNIT_UPKEEP[1], pct);
      const prudent = after * 100 <= cautionOf(state, level) * st.income && after <= cash - RECRUIT_COST + st.income;
      if (prudent || canBurst(state, player, block, st, after, cash)) {
        const spots = empty.filter((i) => analyse(state, player, { type: 'recruit', cell: i }).ok);
        spots.sort((a, b) => enemyNeighbors(state, b, player) - enemyNeighbors(state, a, player) || a - b);
        if (spots.length) {
          spent.set(capIdx, (spent.get(capIdx) ?? 0) + 1);
          return { type: 'recruit', cell: spots[0] };
        }
      }
    }
  }
  return null;
}

/** Repositionne une unité vers le front (une seule fois par unité). */
function bestReposition(state, player, moved) {
  for (const block of blocksOf(state, player)) {
    if (block.length < 2) continue;
    for (const from of block) {
      const c = state.cells[from];
      if (!c.unit || c.unit.attacked || moved.has(from) || isFront(state, from, player)) continue;
      const spots = block.filter((i) => isEmpty(state.cells[i]) && isFront(state, i, player));
      spots.sort((a, b) => enemyNeighbors(state, b, player) - enemyNeighbors(state, a, player) || a - b);
      const to = spots.find((t) => analyse(state, player, { type: 'move', from, to: t }).ok);
      if (to !== undefined) {
        moved.add(to);
        return { type: 'move', from, to };
      }
      moved.add(from);
    }
  }
  return null;
}

/** Joue le tour complet du joueur courant (réveil déjà fait par le moteur), puis le termine. */
export function playTurn(state0, { level = DEFAULT_LEVEL } = {}) {
  if (isCouncil(state0)) return playCouncilTurn(state0, level);
  const cfg = typeof level === 'string' ? LEVELS[level] : level;
  if (!cfg) throw new Error(`Niveau inconnu : ${level}`);
  const player = state0.current;
  const rng = createRng(state0.rng);
  let state = clone(state0);
  const events = [];
  const spent = new Map();
  const moved = new Set();
  const step = (action) => {
    const r = apply(state, player, action);
    if (!r.ok) throw new Error(`Action IA refusée : ${r.reason}`);
    state = r.state;
    events.push(...r.events);
  };
  for (let k = 0; k < MAX_STEPS && !state.over; k++) {
    const action =
      bestAttack(state, player, cfg, rng) ??
      bestMerge(state, player, cfg) ??
      bestBuild(state, player, cfg, spent) ??
      bestReposition(state, player, moved);
    if (!action) break;
    step(action);
  }
  state.rng = rng.state;
  if (state.over) return { state, events };
  const end = endTurn(state);
  return { state: end.state, events: [...events, ...end.events] };
}

/** Mode « IA contre IA » sans affichage : joue une partie entière et renvoie l'état final. */
export function playGame(state, { level = DEFAULT_LEVEL, maxTurns = 1000 } = {}) {
  let s = state;
  for (let k = 0; k < maxTurns && !s.over; k++) s = playTurn(s, { level }).state;
  return s;
}
