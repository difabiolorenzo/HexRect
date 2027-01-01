// Vue DOM de la carte : met à jour le SVG, zoom (molette, pincement) et défilement (glisser) au-delà de l'échelle 1.
import { renderMap } from './map.js';
import { TILE_W } from './geometry.js';

export const MIN_TILE_PX = 48; // cible tactile minimale : une île ne s'affiche jamais plus étroite

const SPIN_MS = 120000; // un tour de rosace pendant votre tour ; dix fois plus vite pendant ceux des autres
const SPIN_FAST = 10;

export function createMapView(container) {
  let zoom = 1;
  let tx = 0;
  let ty = 0;
  let prev = null;
  let svg = null;
  let base = null;
  let minZoom = 1;
  let mapKey = '';
  let spin = null; // animation de la rosace
  let revealKey = '';

  const apply = () => {
    if (!svg || !base) return;
    const w = base.w / zoom;
    const h = base.h / zoom;
    tx = Math.min(Math.max(tx, base.x), base.x + base.w - w);
    ty = Math.min(Math.max(ty, base.y), base.y + base.h - h);
    svg.setAttribute('viewBox', `${tx} ${ty} ${w} ${h}`);
  };

  const setZoom = (z, fx = 0.5, fy = 0.5) => {
    const old = zoom;
    zoom = Math.min(4 * minZoom, Math.max(1, z));
    const w0 = base.w / old;
    const h0 = base.h / old;
    tx += (w0 - base.w / zoom) * fx;
    ty += (h0 - base.h / zoom) * fy;
    apply();
  };

  container.addEventListener('wheel', (e) => {
    if (!svg) return;
    e.preventDefault();
    const r = container.getBoundingClientRect();
    setZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }, { passive: false });

  const pointers = new Map();
  let pinch = 0;
  let moved = 0;
  container.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    moved = 0;
  });
  container.addEventListener('pointermove', (e) => {
    const last = pointers.get(e.pointerId);
    if (!last || !svg) return;
    if (!e.buttons) return up(e); // bouton relâché hors de la carte
    const cur = [e.clientX, e.clientY];
    pointers.set(e.pointerId, cur);
    const r = container.getBoundingClientRect();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) setZoom(zoom * (d / pinch));
      pinch = d;
      moved += 10;
    } else if (zoom > 1) {
      const scale = base.w / zoom / r.width;
      tx -= (cur[0] - last[0]) * scale;
      ty -= (cur[1] - last[1]) * scale;
      moved += Math.abs(cur[0] - last[0]) + Math.abs(cur[1] - last[1]);
      apply();
    }
  });
  const up = (e) => {
    pointers.delete(e.pointerId);
    pinch = 0;
  };
  container.addEventListener('pointerup', up);
  container.addEventListener('pointercancel', up);
  // Un glissement ne doit pas être pris pour un clic sur une case.
  container.addEventListener('click', (e) => { if (moved > 6) e.stopImmediatePropagation(); }, true);

  return {
    /** Redessine la carte ; `state` précédent utilisé pour les animations. */
    update(state, view) {
      const fx = view.fx ?? {};
      const key = `${view.selected ?? ''}|${view.armed ?? ''}`;
      const angle = spin?.currentTime ?? 0;
      spin?.cancel();
      container.innerHTML = renderMap(state, { ...view, fx: { ...fx, reveal: key !== revealKey } }, fx.still ? null : prev);
      revealKey = key;
      prev = state;
      svg = container.querySelector('svg');
      svg.style.setProperty('--horloge', `-${Math.round(performance.now())}ms`); // une boucle CSS continue où elle en était malgré le nouveau dessin
      // La carte est recréée à chaque dessin : la rosace reprend à l'angle où elle était.
      spin = view.spin ? svg.querySelector('.rosace').animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: SPIN_MS, iterations: Infinity }) : null;
      if (spin) {
        spin.currentTime = angle;
        spin.playbackRate = view.spin === 'fast' ? SPIN_FAST : 1;
      }
      const [x, y, w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
      base = { x, y, w, h };
      // Île de 48 px au moins : sur un petit écran la carte démarre agrandie et se fait défiler.
      const fit = Math.min(container.clientWidth / w, container.clientHeight / h);
      minZoom = fit > 0 ? Math.max(1, MIN_TILE_PX / (TILE_W * fit)) : 1;
      if (mapKey !== `${w}x${h}`) {
        mapKey = `${w}x${h}`;
        zoom = minZoom;
        tx = x;
        ty = y;
      }
      apply();
    },
  };
}
