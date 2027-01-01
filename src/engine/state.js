import { createRng } from './rng.js';
import { neighbors, toIndex } from './hex.js';
import { blocksOf, capitalOf, regroup } from './blocks.js';
import { START_CASH, MIN_PLAYERS, MAX_PLAYERS, MODES, RULES } from './constants.js';
import { setupCouncil } from './conseil.js';

export const newCell = () => ({ hole: false, owner: 0, building: null, unit: null, farmOrder: 0, cash: 0, wear: 0 });

/** Version du format d'état ; un état d'une autre version est refusé. */
export const STATE_VERSION = 2;

/** État vide (toutes les cases libres), utile aux tests et au générateur. */
export function emptyState(nc, nl, seed = 1, players = 4) {
  const perOwner = (v) => Array.from({ length: players + 1 }, () => v); // indexé par l'ordre, 0 = libre
  return {
    version: STATE_VERSION,
    rules: 'blocs',
    nc,
    nl,
    seed,
    rng: seed,
    cells: Array.from({ length: nc * nl }, newCell),
    players: Array.from({ length: players }, (_, k) => k + 1),
    eliminated: perOwner(false),
    insolvent: perOwner(false),
    farmSeq: perOwner(0),
    purse: perOwner(0), // règles « Conseil » : bourse de chaque ordre
    assaults: 0, // règles « Conseil » : assauts déjà lancés ce tour
    wave: 1,
    cascade: 0,
    current: 1,
    over: null,
  };
}

/** Mode de départ d'une partie (absent d'un état construit à la main). */
export const modeOf = (state) => state.mode ?? 'classique';

export const clone = (state) => structuredClone(state);
export const serialize = (state) => JSON.stringify(state);

/**
 * Positions des capitales, à une case du bord. Deux ordres : coins opposés ; quatre : les coins ; six : les coins
 * et les milieux des grands côtés ; sinon, réparties à intervalles réguliers sur le tour de la carte.
 */
export function baseCells(nc, nl, players = 4) {
  const right = nc - 2;
  const bottom = nl - 2;
  if (players === 2) return [toIndex(nc, 1, 1), toIndex(nc, right, bottom)];
  if (players === 4) return [toIndex(nc, 1, 1), toIndex(nc, right, 1), toIndex(nc, 1, bottom), toIndex(nc, right, bottom)];
  if (players === 6) {
    const mids = nl >= nc
      ? [toIndex(nc, 1, nl >> 1), toIndex(nc, right, nl >> 1)]
      : [toIndex(nc, nc >> 1, 1), toIndex(nc, nc >> 1, bottom)];
    return [...baseCells(nc, nl, 4), ...mids];
  }
  const ring = [];
  for (let c = 1; c < right; c++) ring.push(toIndex(nc, c, 1));
  for (let r = 1; r < bottom; r++) ring.push(toIndex(nc, right, r));
  for (let c = right; c > 1; c--) ring.push(toIndex(nc, c, bottom));
  for (let r = bottom; r > 1; r--) ring.push(toIndex(nc, 1, r));
  return Array.from({ length: players }, (_, k) => ring[Math.floor((k * ring.length) / players)]);
}

function reachable(state, start) {
  const seen = new Set([start]);
  const queue = [start];
  for (let k = 0; k < queue.length; k++) {
    for (const n of neighbors(state, queue[k])) {
      if (!seen.has(n) && !state.cells[n].hole) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return seen;
}

/** Île d'un seul tenant : environ `holeRate` de trous, seule la plus grande composante est gardée. */
function carveIsland(state, holeRate, rng) {
  for (const c of state.cells) c.hole = rng.next() < holeRate;
  let main = new Set();
  const seen = new Set();
  state.cells.forEach((c, i) => {
    if (c.hole || seen.has(i)) return;
    const part = reachable(state, i);
    part.forEach((k) => seen.add(k));
    if (part.size > main.size) main = part;
  });
  state.cells.forEach((c, i) => (c.hole = !main.has(i)));
}

const DEAL_TRIES = 40;

/**
 * Répartition à la Slay : toutes les cases sont mélangées puis distribuées en parts égales (à une case près ;
 * les cases en trop vont aux derniers à jouer). Parmi plusieurs mélanges, on garde celui où les ordres ont
 * le nombre de cases productives (en bloc de 2 ou plus) le plus proche.
 */
function dealCells(state, rng) {
  const land = state.cells.flatMap((c, i) => (c.hole ? [] : [i]));
  const n = state.players.length;
  let best = null;
  for (let k = 0; k < DEAL_TRIES; k++) {
    for (let a = land.length - 1; a > 0; a--) {
      const b = rng.int(a + 1);
      [land[a], land[b]] = [land[b], land[a]];
    }
    land.forEach((i, j) => (state.cells[i].owner = n - (j % n)));
    const useful = state.players.map((p) => blocksOf(state, p).reduce((s, b) => s + (b.length > 1 ? b.length : 0), 0));
    const low = Math.min(...useful);
    // Un ordre sans bloc de 2 cases serait éliminé d'emblée : ce mélange ne passe qu'en dernier recours.
    const gap = Math.max(...useful) - low + (low ? 0 : 1000);
    if (!best || gap < best.gap) best = { gap, owners: state.cells.map((c) => c.owner) };
  }
  state.cells.forEach((c, i) => (c.owner = best.owners[i]));
  regroup(state, []); // une capitale par bloc de 2 cases ou plus
  // Jouer en premier est un gros avantage quand tout le monde se touche : les premiers ordres n'ont une caisse
  // garnie que dans une partie de leurs blocs (les plus grands), le dernier dans tous.
  const first = n === 2 ? 0.4 : 0.6;
  for (const p of state.players) {
    const caps = blocksOf(state, p).filter((b) => b.length > 1).sort((a, b) => b.length - a.length || a[0] - b[0]).map((b) => capitalOf(state, b));
    const funded = Math.ceil(caps.length * (first + ((1 - first) * (p - 1)) / (n - 1)));
    caps.slice(0, funded).forEach((c) => (c.cash = START_CASH));
  }
}

/**
 * Carte à graine : grille nc × nl, environ 20 % de trous, pour 2 à 6 ordres.
 * Mode « classique » : une base protégée par ordre, le reste est libre. Mode « repartition » : aucune case libre.
 * Les règles (« blocs » ou « conseil ») ne changent pas la carte : même graine, même île.
 * Retourne un état de début de partie (vague 1, tour du joueur 1).
 */
export function createGame({ rules = 'blocs', ...options } = {}) {
  if (!RULES.includes(rules)) throw new Error(`Règles inconnues : ${rules}`);
  const state = createMap(options);
  state.rules = rules;
  if (rules === 'conseil') setupCouncil(state);
  return state;
}

function createMap({ nc = 13, nl = 12, seed = 1, holeRate = 0.2, players = 4, mode = 'classique', rng = createRng(seed) }) {
  if (!Number.isInteger(players) || players < MIN_PLAYERS || players > MAX_PLAYERS) throw new Error(`Il faut ${MIN_PLAYERS} à ${MAX_PLAYERS} ordres.`);
  if (!MODES.includes(mode)) throw new Error(`Mode inconnu : ${mode}`);
  const min = players > 4 ? 7 : 5; // en dessous, les bases se toucheraient
  if (nc < min || nl < min) throw new Error(`La carte doit faire au moins ${min} × ${min}.`);
  const state = emptyState(nc, nl, seed, players);
  state.mode = mode;
  if (mode === 'repartition') {
    carveIsland(state, holeRate, rng);
    dealCells(state, rng);
    state.rng = rng.state;
    return state;
  }
  const bases = baseCells(nc, nl, players);
  const protectedCells = new Set(bases.flatMap((b) => [b, ...neighbors(state, b)]));

  for (let attempt = 0; attempt < 50; attempt++) {
    for (let i = 0; i < state.cells.length; i++) {
      state.cells[i].hole = !protectedCells.has(i) && rng.next() < holeRate;
    }
    const main = reachable(state, bases[0]);
    if (bases.every((b) => main.has(b))) {
      // Les îlots coupés de la carte principale deviennent des trous.
      state.cells.forEach((c, i) => {
        if (!main.has(i)) c.hole = true;
      });
      break;
    }
    if (attempt === 49) state.cells.forEach((c) => (c.hole = false));
  }

  state.players.forEach((p, k) => {
    const cap = state.cells[bases[k]];
    cap.owner = p;
    cap.building = 'capitale';
    cap.cash = START_CASH;
    const around = neighbors(state, bases[k]).filter((n) => !state.cells[n].hole).slice(0, 4);
    around.forEach((n, j) => {
      state.cells[n].owner = p;
      if (j === 0) state.cells[n].unit = { rank: 1, attacked: false };
    });
  });
  state.rng = rng.state;
  return state;
}
