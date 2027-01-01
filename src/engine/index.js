// Moteur de jeu : règles pures, sans DOM ni rendu. État sérialisable, fonctions état → nouvel état.
export const VERSION = '0.1.0';
export * from './constants.js';
export { createRng } from './rng.js';
export { neighborsOf, neighbors, toIndex, toCoords } from './hex.js';
export { createGame, emptyState, STATE_VERSION, clone, serialize, baseCells, modeOf } from './state.js';
export { blockFrom, blocksOf, capitalOf, linkCells, regroup } from './blocks.js';
export { blockStats, upkeepOf, farmCost, towerCost, towerLimit, purgeOrder, settle } from './economy.js';
export { phaseOf, multipliers, checkEnd, wake } from './cycle.js';
export { fmt } from './log.js';
export { defenseOf } from './actions.js';
export { isCouncil, resistanceOf, councilCosts, incomeOf, performCouncil } from './conseil.js';
export { analyse, apply, endTurn, ranking } from './rules.js';
