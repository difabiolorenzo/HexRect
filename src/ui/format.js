// Les cinq formats d'écran du design system et leurs réglages d'interface.
/** portrait 390 × 844, paysage 844 × 390, pliable 884 × 800, tablette 1180 × 820, ordinateur 1440 × 900. */
export function formatOf(width, height) {
  if (height <= 500 && width > height) return 'paysage';
  if (width < 600) return 'portrait';
  if (width <= 1000) return 'pliable';
  if (width <= 1300) return 'tablette';
  return 'ordinateur';
}

export const LOG_LINES = { portrait: 1, paysage: 1, pliable: 4, tablette: 2, ordinateur: 7 };
export const isCompact = (f) => f === 'portrait' || f === 'paysage';
export const hasLegend = (f) => !isCompact(f);
export const housesInRow = (f) => f === 'portrait' || f === 'paysage' || f === 'pliable';
