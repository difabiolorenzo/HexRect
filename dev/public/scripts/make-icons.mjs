// Génère les icônes PNG de l'application (sans bibliothèque : rasterisation et encodage PNG maison).
// Usage : node dev/public/scripts/make-icons.mjs   (les fichiers sont versionnés ; relancer seulement pour changer le dessin)
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const out = join(dirname(fileURLToPath(import.meta.url)), '../../../src/assets');
mkdirSync(out, { recursive: true });

const BG = [0x1e, 0x1a, 0x26];
const GOLD = [0xe2, 0xb4, 0x4f];

/** Point dans un hexagone « pointe en haut » de rayon r centré en (0,0). */
const inHex = (x, y, r) => {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  return ax <= (r * Math.sqrt(3)) / 2 && ay <= r - ax / Math.sqrt(3);
};
const inDiamond = (x, y, r) => Math.abs(x) + Math.abs(y) <= r;

/** Couleur d'un point (coordonnées centrées, unité = taille/2) : fond, hexagone or, hexagone sombre, losange or. */
function shade(x, y, scale) {
  if (inDiamond(x, y, 0.2 * scale)) return GOLD;
  if (inHex(x, y, 0.42 * scale)) return BG;
  if (inHex(x, y, 0.62 * scale)) return GOLD;
  return BG;
}

function png(size, scale) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const ss = 3; // suréchantillonnage 3 × 3
  for (let py = 0; py < size; py++) {
    raw[py * (size * 3 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const x = ((px + (sx + 0.5) / ss) / size) * 2 - 1;
        const y = ((py + (sy + 0.5) / ss) / size) * 2 - 1;
        const [cr, cg, cb] = shade(x, y, scale);
        r += cr; g += cg; b += cb;
      }
      const o = py * (size * 3 + 1) + 1 + px * 3;
      raw[o] = Math.round(r / ss ** 2); raw[o + 1] = Math.round(g / ss ** 2); raw[o + 2] = Math.round(b / ss ** 2);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Icônes « any » : l'hexagone remplit la zone ; « maskable » : réduit pour rester dans la zone sûre (80 %).
const files = { 'icon-192.png': [192, 1.45], 'icon-512.png': [512, 1.45], 'icon-maskable-512.png': [512, 1.05], 'apple-touch-icon.png': [180, 1.2] };
for (const [name, [size, scale]] of Object.entries(files)) writeFileSync(join(out, name), png(size, scale));

writeFileSync(join(out, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200">
  <rect x="-100" y="-100" width="200" height="200" fill="#1e1a26"/>
  <polygon points="0,-90 78,-45 78,45 0,90 -78,45 -78,-45" fill="#e2b44f"/>
  <polygon points="0,-61 53,-30.5 53,30.5 0,61 -53,30.5 -53,-30.5" fill="#1e1a26"/>
  <polygon points="0,-29 29,0 0,29 -29,0" fill="#e2b44f"/>
</svg>
`);
console.log('Icônes générées dans src/assets/');
