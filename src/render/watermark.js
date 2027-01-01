// Filigrane de géométrie sacrée (design system, fiche Carte) : deux cercles, deux triangles opposés et un carré,
// dessinés sur un repère de 800 × 800 centré et étiré pour couvrir la carte. Décoratif (aria-hidden).
// Le tracé est centré sur 0,0 pour que view.js puisse faire tourner `.rosace` ; le cadre de découpe, lui, ne tourne pas.
const p = (n) => +n.toFixed(2);

export function watermark(x, y, width, height) {
  const k = Math.max(width, height) / 800;
  const cx = x + width / 2;
  const cy = y + height / 2;
  const P = (a, b) => `${p((a - 400) * k)},${p((b - 400) * k)}`;
  return (
    `<g class="watermark" aria-hidden="true" fill="none" clip-path="url(#map-clip)">` +
    `<g transform="translate(${p(cx)} ${p(cy)})"><g class="rosace">` +
    `<circle r="${p(150 * k)}"/><circle r="${p(300 * k)}"/>` +
    `<polygon points="${P(400, 100)} ${P(660, 550)} ${P(140, 550)}"/>` +
    `<polygon points="${P(400, 700)} ${P(140, 250)} ${P(660, 250)}"/>` +
    `<rect x="${p(-212 * k)}" y="${p(-212 * k)}" width="${p(424 * k)}" height="${p(424 * k)}"/></g></g></g>`
  );
}
