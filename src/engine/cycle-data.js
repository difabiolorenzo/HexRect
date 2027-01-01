import { PHASES, CASCADE_UPKEEP } from './constants.js';

export const phaseOf = (wave) => PHASES.find((p) => wave >= p.from && wave <= p.to);

/** Multiplicateurs réellement appliqués (en %) : la cascade impose l'entretien ×1,50. */
export const multipliers = (state) => {
  const p = phaseOf(state.wave);
  return { upkeep: state.cascade > 0 ? CASCADE_UPKEEP : p.upkeep, defense: p.defense };
};
