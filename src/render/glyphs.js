// Glyphes sur grille de 24 px. Pièces et bâtiments : silhouettes pleines, lisibles sur une petite case ; `evenodd` y découpe les détails.
// Unités : un seul personnage, qui garde ce qu'il a et gagne un attribut par rang (épée, bouclier, couronne). Sceaux : au trait, dont l'épaisseur est héritée (CSS).
const g = (d) => `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></g>`;
const plein = (d) => `<path fill="currentColor" fill-rule="evenodd" stroke="currentColor" stroke-width="0.8" stroke-linejoin="round" d="${d}"/>`;
const TETE = 'M12 3.4a3.9 3.9 0 1 0 .01 0z';
const CORPS = 'M9.4 12.2h5.2c2.9 0 5 1.9 5.6 5l-3.4.7.9 4.7h-4.2L12 19.6l-1.5 3H6.3l.9-4.7-3.4-.7c.6-3.1 2.7-5 5.6-5z';
const EPEE = 'M3.4.6L4.9 2.8v8h1.8v1.7H4.9v2.6h-3v-2.6H.1v-1.7h1.8v-8z';
// Le bouclier passe devant le corps : épaules et pieds dépassent, un vide le détache.
const PORTEUR = 'M9.4 12.2h5.2c1.5 0 2.8.5 3.8 1.4H5.6c1-.9 2.3-1.4 3.8-1.4z';
const BOUCLIER = 'M5.4 15.2h13.2c0 4-2.4 6.8-6.6 8.4-4.2-1.6-6.6-4.4-6.6-8.4zM12 16.4l-2.2 2.4 2.2 2.6 2.2-2.6z';
const COURONNE = 'M7.2.8l2.5 2L12 .2l2.3 2.6 2.5-2-.7 4.6H7.9z';

export const GLYPHS = {
  'unit-1': plein(TETE + CORPS),
  'unit-2': plein(TETE + CORPS + EPEE),
  'unit-3': plein(TETE + PORTEUR + BOUCLIER + EPEE),
  'unit-4': plein(`M8.1 7h7.8v.4a3.9 3.9 0 0 1-7.8 0z${PORTEUR}${BOUCLIER}${EPEE}${COURONNE}`),
  capitale: plein('M4 16.6L2 6.6l5.6 4L12 3.4l4.4 7.2 5.6-4-2 10zM4 18.8h16v2.6H4z'),
  ferme: plein('M11.4 22V9h1.2v13zM12 1.6c1.9 1.9 1.9 4.1 0 6-1.9-1.9-1.9-4.1 0-6zM11 11.8c-2.9 0-4.6-1.6-4.6-4.6 2.9 0 4.6 1.6 4.6 4.6zM13 11.8c2.9 0 4.6-1.6 4.6-4.6-2.9 0-4.6 1.6-4.6 4.6zM11 16.6c-3.1 0-5-1.7-5-4.8 3.1 0 5 1.7 5 4.8zM13 16.6c3.1 0 5-1.7 5-4.8-3.1 0-5 1.7-5 4.8zM11 21.4c-3.1 0-5-1.7-5-4.8 3.1 0 5 1.7 5 4.8zM13 21.4c3.1 0 5-1.7 5-4.8-3.1 0-5 1.7-5 4.8z'),
  tour: plein('M5 2.4h3.4v2.4h2V2.4h3.2v2.4h2V2.4H19v5.8l-2.2 1.8v8.4H7.2V10L5 8.2zM10.7 11.4v3.4h2.6v-3.4a1.3 1.3 0 0 0-2.6 0zM4.4 19.6h15.2V22H4.4z'),
  assaut: plein('M21.4 2.6l-.8 5L11.4 16.8 7.2 12.6 16.4 3.4zM5.4 12.2l6.4 6.4-1.7 1.7-6.4-6.4zM5.6 16.6l1.8 1.8-3 3-1.8-1.8z'),
  village: plein('M1.8 12.2L12 2.4l3.4 3.3V3.2h3.2v5.5l3.6 3.5-1.5 1.6-1.3-1.2V22h-5.2v-6.2h-4.4V22H4.6v-9.4l-1.3 1.2z'),
  fort: plein('M2 4.4h2.3v2h2v-2h2.4v5h1.1v-2h1.5v2h1.4v-2h1.5v2h1.1v-5h2.4v2h2v-2H22v17h-7.2v-4.2a2.8 2.8 0 0 0-5.6 0v4.2H2z'),
  recrue: plein(`${TETE}${CORPS}M19.4 3h2v2.6H24v2h-2.6v2.6h-2V7.6h-2.6v-2h2.6z`),
  // Sceaux des ordres (Maisons) : affichés dans l'interface, jamais sur les îles.
  'seal-1': g('M12 5l7 7-7 7-7-7z'),
  'seal-2': g('M12 5l6 9H6zM12 14v6M9 17h6'),
  'seal-3': g('M12 8a4 4 0 1 0 .01 0zM12 16v5M9.5 18.5h5'),
  'seal-4': g('M6 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0M6 12h12'),
  'seal-5': g('M9 4v15M6 8h7M9 14c1-4 7-4 7 0 0 3-3 3-2 6'),
  'seal-6': g('M6 6h12v12H6zM6 6l12 12'),
};

/** Vous (or) et les ordres adverses. Plomb et Vitriol, pour 5 et 6 équipes, s'ajoutent au design system. */
export const ORDERS = { 1: 'Vous', 2: 'Soufre', 3: 'Mercure', 4: 'Sel', 5: 'Plomb', 6: 'Vitriol' };

export const defs = () =>
  Object.entries(GLYPHS)
    .map(([id, body]) => `<symbol id="g-${id}" viewBox="0 0 24 24">${body}</symbol>`)
    .join('');

export const use = (id, x, y, size, cls = 'glyph') =>
  `<use class="${cls}" href="#g-${id}" x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${+size.toFixed(2)}" height="${+size.toFixed(2)}"/>`;
