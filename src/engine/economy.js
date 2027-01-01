import { blocksOf, capitalOf, regroup } from './blocks.js';
import {
  CASH_CAP, UNIT_UPKEEP, TOWER_UPKEEP, FARM_INCOME, FARM_BASE_COST, FARM_COST_STEP,
  TOWER_BASE_COST, TOWER_COST_STEP, TOWER_CELLS_PER,
} from './constants.js';
import { multipliers } from './cycle-data.js';
import { event, fmt } from './log.js';

/** Entretien total arrondi une seule fois au plafond : max(0, ceil(base × m)). `pct` est en pourcentage. */
export const upkeepOf = (base, pct) => Math.max(0, Math.floor((base * pct + 99) / 100));

export function blockStats(state, block) {
  let farms = 0;
  let towers = 0;
  let base = 0;
  for (const i of block) {
    const c = state.cells[i];
    if (c.building === 'ferme') farms++;
    if (c.building === 'tour') {
      towers++;
      base += TOWER_UPKEEP;
    }
    if (c.unit) base += UNIT_UPKEEP[c.unit.rank];
  }
  const hasCapital = block.length >= 2 && capitalOf(state, block) !== null;
  return { size: block.length, farms, towers, base, income: hasCapital ? block.length + FARM_INCOME * farms : 0, hasCapital };
}

export const farmCost = (state, owner) =>
  FARM_BASE_COST + FARM_COST_STEP * state.cells.filter((c) => c.owner === owner && c.building === 'ferme').length;
export const towerCost = (state, block) => TOWER_BASE_COST + TOWER_COST_STEP * blockStats(state, block).towers;
export const towerLimit = (block) => Math.floor(block.length / TOWER_CELLS_PER);

/** Éléments purgeables d'un bloc, dans l'ordre : unités (plus fort entretien), fermes (plus récentes), tours. */
export function purgeOrder(state, block) {
  const c = state.cells;
  const units = block.filter((i) => c[i].unit).sort((a, b) => c[b].unit.rank - c[a].unit.rank || a - b).map((i) => ({ i, kind: 'unité' }));
  const farms = block.filter((i) => c[i].building === 'ferme').sort((a, b) => c[b].farmOrder - c[a].farmOrder).map((i) => ({ i, kind: 'ferme' }));
  const towers = block.filter((i) => c[i].building === 'tour').sort((a, b) => b - a).map((i) => ({ i, kind: 'tour' }));
  return [...units, ...farms, ...towers];
}

function purge(state, item) {
  const c = state.cells[item.i];
  if (item.kind === 'unité') c.unit = null;
  else {
    c.building = null;
    c.farmOrder = 0;
  }
}

/**
 * Bilan de fin de tour d'un ordre, bloc par bloc : encaisser, payer, déficit → caisse à 0 et purge.
 * Hors cascade : une unité (la plus haute d'abord). En cascade : 1 élément au tour 1, 2 ensuite, sans remboursement.
 * Un bloc d'une seule case ne rapporte rien et ses unités désertent.
 */
export function settle(state, owner, events) {
  regroup(state, events);
  if (state.eliminated[owner]) return;
  const pct = multipliers(state).upkeep;
  let deficit = false;
  for (const block of blocksOf(state, owner)) {
    if (block.length === 1) {
      const c = state.cells[block[0]];
      if (c.unit) {
        events.push(event(state, 'desertion', `Ordre ${owner} : l'unité de rang ${c.unit.rank} d'un bloc sans capitale déserte (bloc de 1 case).`, { owner, cell: block[0] }));
        c.unit = null;
      }
      continue;
    }
    const cap = capitalOf(state, block);
    const st = blockStats(state, block);
    const due = upkeepOf(st.base, pct);
    const total = cap.cash + st.income;
    if (total >= due) {
      const before = cap.cash;
      cap.cash = Math.min(CASH_CAP, total - due);
      events.push(event(state, 'bilan', `Ordre ${owner}, bloc de ${st.size} cases : revenu +${st.income}, entretien ${st.base} × ${fmt(pct)} = ${due} (arrondi au plafond), caisse ${before} → ${cap.cash} (plafond ${CASH_CAP}).`, { owner, income: st.income, due, cash: cap.cash }));
      continue;
    }
    deficit = true;
    cap.cash = 0;
    const n = state.cascade > 0 ? (state.cascade === 1 ? 1 : 2) : 1;
    const items = purgeOrder(state, block).filter((it) => state.cascade > 0 || it.kind === 'unité').slice(0, n);
    items.forEach((it) => purge(state, it));
    const what = items.length ? items.map((it) => `${it.kind} (case ${it.i})`).join(', ') : 'rien à purger';
    events.push(event(state, state.cascade > 0 ? 'cascade' : 'faillite', `Ordre ${owner}, bloc de ${st.size} cases : entretien ${due} (${st.base} × ${fmt(pct)}) > caisse + revenu ${total} ; caisse à 0, purge de ${n} élément${n > 1 ? 's' : ''} : ${what}.`, { owner, due, total, purged: items.map((it) => it.i) }));
  }
  state.insolvent[owner] = deficit;
}
