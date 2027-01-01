import { emptyState } from '../../../src/engine/state.js';

/** Construit un état à la main : own(state, joueur, ...indices). Les index sont ligne × nc + colonne. */
export function own(state, owner, ...cells) {
  for (const i of cells) state.cells[i].owner = owner;
  return state;
}
export const cap = (state, i, cash = 0) => {
  state.cells[i].building = 'capitale';
  state.cells[i].cash = cash;
};
export const unit = (state, i, rank) => {
  state.cells[i].unit = { rank, attacked: false };
};
/**
 * Carte 10 × 4 ; ligne r commence à l'indice 10 × r.
 * Les joueurs hors de `used` reçoivent un petit bloc témoin sur la ligne 3 pour rester en vie
 * (sinon le moteur les élimine et clôt la partie).
 */
export function grid(nc = 10, nl = 4, used = [1]) {
  const s = emptyState(nc, nl);
  [[1, 30], [2, 33], [3, 36], [4, 38]].forEach(([p, i]) => {
    if (used.includes(p)) return;
    own(s, p, i, i + 1);
    cap(s, i, 0);
  });
  return s;
}
