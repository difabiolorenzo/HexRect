// Aiguillage : chaque partie suit le jeu de règles inscrit dans son état (`state.rules`).
import { analyse as analyseBlocks, apply as applyBlocks, endTurn as endTurnBlocks } from './actions.js';
import { ranking as rankingBlocks } from './cycle.js';
import { analyseCouncil, applyCouncil, endTurnCouncil, isCouncil, rankingCouncil } from './conseil.js';

export const analyse = (state, player, action) => (isCouncil(state) ? analyseCouncil : analyseBlocks)(state, player, action);
export const apply = (state, player, action) => (isCouncil(state) ? applyCouncil : applyBlocks)(state, player, action);
export const endTurn = (state) => (isCouncil(state) ? endTurnCouncil : endTurnBlocks)(state);
export const ranking = (state) => (isCouncil(state) ? rankingCouncil : rankingBlocks)(state);
