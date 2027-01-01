import { neighbors } from './hex.js';
import { CASH_CAP } from './constants.js';
import { event } from './log.js';

/** Bloc connecté contenant la case `start` (parcours en largeur). */
export function blockFrom(state, start) {
  const owner = state.cells[start].owner;
  const queue = [start];
  const seen = new Set(queue);
  for (let k = 0; k < queue.length; k++) {
    for (const n of neighbors(state, queue[k])) {
      const c = state.cells[n];
      if (!seen.has(n) && !c.hole && c.owner === owner) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return queue;
}

export function blocksOf(state, owner) {
  const seen = new Set();
  const out = [];
  state.cells.forEach((c, i) => {
    if (c.owner === owner && !c.hole && !seen.has(i)) {
      const block = blockFrom(state, i);
      block.forEach((x) => seen.add(x));
      out.push(block);
    }
  });
  return out;
}

export const capitalOf = (state, block) => {
  const i = block.find((k) => state.cells[k].building === 'capitale');
  return i === undefined ? null : state.cells[i];
};

/** Cases de liaison : points d'articulation du bloc (algorithme de Tarjan). */
export function linkCells(state, block) {
  const inBlock = new Set(block);
  const disc = new Map();
  const low = new Map();
  const links = new Set();
  let t = 0;
  const dfs = (u, parent) => {
    disc.set(u, ++t);
    low.set(u, t);
    let children = 0;
    for (const v of neighbors(state, u)) {
      if (!inBlock.has(v)) continue;
      if (!disc.has(v)) {
        children++;
        dfs(v, u);
        low.set(u, Math.min(low.get(u), low.get(v)));
        if (parent !== -1 && low.get(v) >= disc.get(u)) links.add(u);
      } else if (v !== parent) {
        low.set(u, Math.min(low.get(u), disc.get(v)));
      }
    }
    if (parent === -1 && children > 1) links.add(u);
  };
  if (block.length) dfs(block[0], -1);
  return links;
}

function pickCapitalCell(state, block) {
  const inBlock = new Set(block);
  const score = (i) => neighbors(state, i).filter((n) => inBlock.has(n)).length;
  const best = (list) => list.sort((a, b) => score(b) - score(a) || a - b)[0];
  const c = state.cells;
  const free = block.filter((i) => !c[i].building && !c[i].unit);
  if (free.length) return best(free);
  const noBuilding = block.filter((i) => !c[i].building);
  if (noBuilding.length) return best(noBuilding);
  return best(block.slice());
}

/**
 * Regroupement après chaque changement de carte :
 * - bloc d'une seule case : pas de capitale ;
 * - bloc coupé sans capitale : nouvelle capitale à caisse vide ;
 * - deux capitales dans un bloc : une seule reste, caisses fusionnées (plafonnées) ;
 * - ordre sans aucune capitale : éliminé (ses cases redeviennent libres).
 */
export function regroup(state, events) {
  for (const owner of state.players) {
    if (state.eliminated[owner]) continue;
    for (const block of blocksOf(state, owner)) {
      const caps = block.filter((i) => state.cells[i].building === 'capitale');
      if (block.length === 1) {
        if (caps.length) {
          const c = state.cells[caps[0]];
          c.building = null;
          c.cash = 0;
          events.push(event(state, 'isolement', `Ordre ${owner} : un bloc d'une seule case ne garde pas de capitale (règle : 2 cases minimum).`, { owner }));
        }
      } else if (caps.length === 0) {
        const i = pickCapitalCell(state, block);
        const c = state.cells[i];
        if (c.building) events.push(event(state, 'coupure', `Ordre ${owner} : un bâtiment (${c.building}) cède la place à la nouvelle capitale.`, { owner, cell: i }));
        c.building = 'capitale';
        c.cash = 0;
        events.push(event(state, 'coupure', `Ordre ${owner} : bloc de ${block.length} cases coupé de sa capitale, nouvelle capitale à caisse vide (0 pièce).`, { owner, cell: i, size: block.length }));
      } else if (caps.length > 1) {
        const total = caps.reduce((s, i) => s + state.cells[i].cash, 0);
        const keep = Math.min(CASH_CAP, total);
        caps.forEach((i, k) => {
          state.cells[i].cash = k === 0 ? keep : 0;
          if (k > 0) state.cells[i].building = null;
        });
        events.push(event(state, 'fusion', `Ordre ${owner} : deux blocs se rejoignent, caisses fusionnées ${total} → ${keep} (plafond ${CASH_CAP}).`, { owner, total, kept: keep }));
      }
    }
    if (!state.cells.some((c) => c.owner === owner && c.building === 'capitale')) {
      state.eliminated[owner] = true;
      state.cells.forEach((c) => {
        if (c.owner === owner) Object.assign(c, { owner: 0, building: null, unit: null, farmOrder: 0, cash: 0 });
      });
      events.push(event(state, 'elimination', `Ordre ${owner} éliminé : plus aucune capitale (bloc de 2 cases minimum).`, { owner }));
    }
  }
}
