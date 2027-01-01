// Grille hexagonale en lignes décalées (« odd-r » : les lignes impaires sont décalées vers la droite).
// Une case est identifiée par son indice i = ligne * nc + colonne.
const EVEN = [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]];
const ODD = [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]];
const memo = new Map();

export const toIndex = (nc, c, r) => r * nc + c;
export const toCoords = (nc, i) => [i % nc, Math.floor(i / nc)];

/** Les (jusqu'à 6) voisins d'une case, selon la parité de sa ligne. */
export function neighborsOf(nc, nl, i) {
  const [c, r] = toCoords(nc, i);
  const out = [];
  for (const [dc, dr] of r % 2 ? ODD : EVEN) {
    const cc = c + dc;
    const rr = r + dr;
    if (cc >= 0 && cc < nc && rr >= 0 && rr < nl) out.push(toIndex(nc, cc, rr));
  }
  return out;
}

/** Version mémoïsée, indexée par la taille de la grille. */
export function neighbors(state, i) {
  const key = `${state.nc}x${state.nl}`;
  let table = memo.get(key);
  if (!table) {
    table = Array.from({ length: state.nc * state.nl }, (_, k) => neighborsOf(state.nc, state.nl, k));
    memo.set(key, table);
  }
  return table[i];
}
