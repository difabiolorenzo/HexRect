// Navigation clavier sur la grille hexagonale (lignes décalées) et raccourcis.
import { TILE_W } from '../render/geometry.js';

const xOf = (nc, c, r) => c * TILE_W + (r % 2 ? TILE_W / 2 : 0);

/**
 * Case voisine dans la direction d'une flèche. Gauche et droite sautent les trous de la ligne ;
 * haut et bas visent la case la plus proche à l'horizontale dans la ligne voisine (la suivante s'il n'y en a pas).
 * Renvoie `from` quand il n'y a nulle part où aller.
 */
export function moveFocus(state, from, key) {
  const { nc, nl, cells } = state;
  const r = Math.floor(from / nc);
  const c = from % nc;
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const step = key === 'ArrowLeft' ? -1 : 1;
    for (let cc = c + step; cc >= 0 && cc < nc; cc += step) if (!cells[r * nc + cc].hole) return r * nc + cc;
    return from;
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const d = key === 'ArrowUp' ? -1 : 1;
    const x0 = xOf(nc, c, r);
    for (let rr = r + d; rr >= 0 && rr < nl; rr += d) {
      let best = -1;
      let bestDx = Infinity;
      for (let cc = 0; cc < nc; cc++) {
        if (cells[rr * nc + cc].hole) continue;
        const dx = Math.abs(xOf(nc, cc, rr) - x0);
        if (dx < bestDx) {
          bestDx = dx;
          best = rr * nc + cc;
        }
      }
      if (best >= 0 && bestDx <= TILE_W) return best;
    }
  }
  return from;
}

/** Case qui reçoit le focus au départ : la capitale du joueur, sinon sa première case, sinon la première case utilisable. */
export function firstFocus(state, player) {
  const cap = state.cells.findIndex((c) => c.owner === player && c.building === 'capitale');
  if (cap >= 0) return cap;
  const own = state.cells.findIndex((c) => c.owner === player);
  return own >= 0 ? own : state.cells.findIndex((c) => !c.hole);
}

export const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Ordres des touches 1, 2 et 3 selon les règles. */
export const ORDER_KEYS = { blocs: ['recruit', 'farm', 'tower'], conseil: ['assault', 'village', 'fort'] };

/** Raccourcis : 1, 2, 3 = les trois ordres, F finir la vague, Z annuler, Échap désarmer. */
export const SHORTCUTS = {
  1: { action: 'arm', index: 0 },
  2: { action: 'arm', index: 1 },
  3: { action: 'arm', index: 2 },
  f: { action: 'finish' },
  z: { action: 'undo' },
  Escape: { action: 'cancel' },
};

export function shortcutFor(e) {
  if (e.altKey) return null;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return SHORTCUTS.z;
  if (e.ctrlKey || e.metaKey) return null;
  return SHORTCUTS[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? null;
}
