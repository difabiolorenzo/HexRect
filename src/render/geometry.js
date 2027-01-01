// Géométrie des îles (design system, fiche Île, viewBox 60 × 80) : dessus hexagonal « pointe en haut »,
// flanc rocheux découpé dessous. Pas horizontal 60 ; pas vertical 60 × 0,866 ; lignes impaires décalées de 30.
export const TILE_W = 60;
export const TILE_H = 80;
export const FACE_H = TILE_W / 0.866; // 69,28 : encombrement nominal du dessus
export const ROW_STEP = TILE_W * 0.866; // 51,96
export const FLANK = TILE_H - FACE_H; // 10,72
export const PAD = 14;

export const origin = (nc, i) => {
  const c = i % nc;
  const r = Math.floor(i / nc);
  return { x: c * TILE_W + (r % 2 ? TILE_W / 2 : 0), y: r * ROW_STEP };
};

export const mapSize = (nc, nl) => ({
  width: nc * TILE_W + TILE_W / 2,
  height: (nl - 1) * ROW_STEP + TILE_H,
});

/** Dessus de l'île : `M30 2L58 18V51L30 67L2 51V18Z`. */
export const FACE = 'M30 2L58 18V51L30 67L2 51V18Z';
/** Flanc rocheux sous le dessus. */
export const FLANK_PATH = 'M2 50L30 67L58 50L57 58L46 64L41 72L31 79L21 70L13 66L3 58Z';
/** Pointillé de cible, en retrait du bord. */
export const TARGET = 'M30 9L52 21.5V47.5L30 60L8 47.5V21.5Z';
/** Losange doré des liaisons, à gauche. */
export const LINK = 'M12 40l5.5 5.5L12 51l-5.5-5.5z';
