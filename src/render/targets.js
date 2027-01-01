import { analyse, blockFrom, neighbors } from '../engine/index.js';

/** Règles « Conseil » : cases où l'ordre armé est possible (assaut sur les voisines, bâtiment sur les siennes). */
export function councilTargets(state, player, type) {
  const cells = new Set(state.cells.flatMap((_, cell) => (analyse(state, player, { type, cell }).ok ? [cell] : [])));
  return type === 'assault' ? { own: new Set(), enemy: cells } : { own: cells, enemy: new Set() };
}

/** Cibles possibles de l'unité choisie : cases du bloc (déplacement, fusion) et cases à prendre. */
export function computeTargets(state, player, from) {
  const own = new Set();
  const enemy = new Set();
  const c = state.cells[from];
  if (!c || !c.unit || c.owner !== player) return { own, enemy };
  const block = blockFrom(state, from);
  const candidates = new Set(block);
  for (const i of block) for (const n of neighbors(state, i)) candidates.add(n);
  for (const to of candidates) {
    const r = analyse(state, player, { type: 'move', from, to });
    if (!r.ok) continue;
    (r.kind === 'attack' ? enemy : own).add(to);
  }
  return { own, enemy };
}
