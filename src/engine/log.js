// Journal d'événements typés : le texte donne toujours la règle et le chiffre.
export const fmt = (pct) => String(pct / 100).replace('.', ',');
export const event = (state, type, text, data = {}) => ({ type, wave: state.wave, text, ...data });
