// IA des règles « Conseil » : prendre les cases libres, bâtir des villages à l'abri, des forts au front, puis attaquer.
import { neighbors, createRng, endTurn, resistanceOf, councilCosts, performCouncil, LAST_WAVE } from '../engine/index.js';

// `cheap` : prix d'assaut jusqu'auquel elle attaque avant de bâtir. `villages` : part (en %) du reste mise en villages.
// `spend` : part (en %) de la bourse qu'elle ose dépenser. `noise` : hésitation au choix des cibles (0 = la meilleure).
const COUNCIL_LEVELS = {
  facile: { cheap: 1, villages: 50, spend: 50, forts: false, noise: 4 },
  normal: { cheap: 1, villages: 50, spend: 80, forts: true, noise: 2 },
  difficile: { cheap: 2, villages: 100, spend: 100, forts: true, noise: 0.3 },
};
const LAST_VILLAGE_WAVE = 18; // ensuite un village n'a plus le temps de servir
const FORT_FROM_WAVE = 4;
const FORT_PURSE = 9; // garde de quoi attaquer après le fort

/** Joue le tour complet du joueur courant, puis le termine. */
export function playCouncilTurn(state0, level) {
  const cfg = typeof level === 'string' ? COUNCIL_LEVELS[level] : level;
  if (!cfg) throw new Error(`Niveau inconnu : ${level}`);
  const state = structuredClone(state0);
  const player = state.current;
  const rng = createRng(state.rng);
  const events = [];
  const { cells } = state;
  const saved = state.wave < LAST_WAVE ? Math.floor((state.purse[player] * (100 - cfg.spend)) / 100) : 0;
  const purse = () => state.purse[player] - saved;
  const mine = () => cells.flatMap((c, i) => (c.owner === player ? [i] : []));
  const foes = (i) => neighbors(state, i).filter((n) => cells[n].owner && cells[n].owner !== player).length;
  const allies = (i) => neighbors(state, i).filter((n) => cells[n].owner === player).length;
  const act = (type, cell) => performCouncil(state, player, { type, cell }, events).ok;

  /** Meilleure cible au contact : peu résistante, précieuse, bien entourée par nos cases. */
  const target = (accept) => {
    let best = null;
    const front = new Set(mine().flatMap((i) => neighbors(state, i)));
    for (const i of front) {
      const c = cells[i];
      if (c.hole || c.owner === player || !accept(c)) continue;
      const score = (c.building === 'village' ? 0.6 : 0) + 0.15 * allies(i) - resistanceOf(state, i) + rng.next() * cfg.noise;
      if (!best || score > best.score) best = { i, score };
    }
    return best?.i;
  };
  /** Enchaîne les prises tant qu'un assaut coûte au plus `maxCost`. */
  const conquer = (accept, maxCost) => {
    const affordable = () => councilCosts(state).assault <= Math.min(maxCost, purse());
    while (!state.over && affordable()) {
      const i = target(accept);
      if (i === undefined) return;
      while (cells[i].owner !== player && affordable() && act('assault', i));
    }
  };
  const empty = () => mine().filter((i) => !cells[i].building);

  // Un assaut bon marché rapporte plus qu'un village ; au-delà de `cheap`, c'est l'inverse.
  conquer((c) => !c.owner, cfg.cheap);
  conquer(() => true, cfg.cheap);
  if (state.wave <= LAST_VILLAGE_WAVE) {
    let budget = Math.floor((purse() * cfg.villages) / 100);
    for (const i of empty().filter((k) => !foes(k)).sort((x, y) => allies(y) - allies(x) || x - y)) {
      if (budget < councilCosts(state).village || purse() < councilCosts(state).village || !act('village', i)) break;
      budget -= councilCosts(state).village;
    }
  }
  if (cfg.forts && state.wave >= FORT_FROM_WAVE && purse() >= FORT_PURSE) {
    const spot = empty().filter((i) => foes(i) >= 2).sort((x, y) => foes(y) - foes(x) || x - y)[0];
    if (spot !== undefined) act('fort', spot);
  }
  conquer(() => true, Infinity);

  state.rng = rng.state;
  if (state.over) return { state, events };
  const end = endTurn(state);
  return { state: end.state, events: [...events, ...end.events] };
}
