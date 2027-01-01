// Fichier généré par scripts/bundle.mjs : ne pas modifier à la main.
(function () {
'use strict';
const __defs = {};
const __cache = {};
const __def = (name, fn) => { __defs[name] = fn; };
const __req = (name) => {
  if (!__cache[name]) {
    __cache[name] = {};
    __defs[name](__cache[name], __req);
  }
  return __cache[name];
};

__def("src/engine/constants.js", function (__exp, __req) {
// Valeurs de départ (prototype et dossier de conception) ; à rééquilibrer en test.
const CASH_CAP = 60; // plafond de caisse par bloc
const RECRUIT_COST = 10;
const START_CASH = 10;
const UNIT_UPKEEP = [0, 2, 6, 14, 30]; // indexé par le rang (1 à 4)
const TOWER_UPKEEP = 1;
const MAX_RANK = 4;
const FARM_INCOME = 4; // en plus du +1 de la case
const FARM_BASE_COST = 12;
const FARM_COST_STEP = 4;
const TOWER_BASE_COST = 15;
const TOWER_COST_STEP = 5;
const TOWER_CELLS_PER = 4;
const TOWER_DEFENSE = 2;
const CAPITAL_DEFENSE = 1;
const UNIT_NAMES = ['', 'Apprenti', 'Adepte', 'Maître', 'Grand Maître'];
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 6;
/** Départs : « classique » (une base par ordre, îles libres) ou « repartition » (toutes les cases distribuées, comme dans Slay). */
const MODES = ['classique', 'repartition'];
/** Jeux de règles : « blocs » (unités, caisse par bloc) ou « conseil » (une bourse, assauts et bâtiments achetés). */
const RULES = ['blocs', 'conseil'];
const LAST_WAVE = 22;
const CASCADE_TURNS = 3;
const CASCADE_UPKEEP = 150;

// Règles « Conseil ».
const ASSAULT_COST = 1;
const ASSAULT_STEP = 4; // +1 pièce tous les 4 assauts du même tour
const VILLAGE_COST = 2;
const VILLAGE_INCOME = 2; // en plus du +1 de la case ; à +1, tout miser sur l'attaque gagnait toujours
const FORT_COST = 3;
const FORT_RESIST = 2;
const OWNED_RESIST = 2;
const FREE_RESIST = 1;
const FIRST_INCOME = 40; // part (en %) du premier revenu versée à l'ordre 1

// Multiplicateurs en pourcentage entiers : aucun arrondi flottant. `key` : thème de couleurs (data-phase).
const PHASES = [
  { from: 1, to: 7, key: 'nigredo', name: 'Phase 1', upkeep: 120, defense: 90 },
  { from: 8, to: 14, key: 'albedo', name: 'Phase 2', upkeep: 100, defense: 120 },
  { from: 15, to: 21, key: 'rubedo', name: 'Phase 3', upkeep: 90, defense: 100 },
  { from: 22, to: 22, key: 'cloture', name: 'Finale', upkeep: 150, defense: 80 },
];

__exp.CASH_CAP = CASH_CAP;
__exp.RECRUIT_COST = RECRUIT_COST;
__exp.START_CASH = START_CASH;
__exp.UNIT_UPKEEP = UNIT_UPKEEP;
__exp.TOWER_UPKEEP = TOWER_UPKEEP;
__exp.MAX_RANK = MAX_RANK;
__exp.FARM_INCOME = FARM_INCOME;
__exp.FARM_BASE_COST = FARM_BASE_COST;
__exp.FARM_COST_STEP = FARM_COST_STEP;
__exp.TOWER_BASE_COST = TOWER_BASE_COST;
__exp.TOWER_COST_STEP = TOWER_COST_STEP;
__exp.TOWER_CELLS_PER = TOWER_CELLS_PER;
__exp.TOWER_DEFENSE = TOWER_DEFENSE;
__exp.CAPITAL_DEFENSE = CAPITAL_DEFENSE;
__exp.UNIT_NAMES = UNIT_NAMES;
__exp.MIN_PLAYERS = MIN_PLAYERS;
__exp.MAX_PLAYERS = MAX_PLAYERS;
__exp.MODES = MODES;
__exp.RULES = RULES;
__exp.LAST_WAVE = LAST_WAVE;
__exp.CASCADE_TURNS = CASCADE_TURNS;
__exp.CASCADE_UPKEEP = CASCADE_UPKEEP;
__exp.ASSAULT_COST = ASSAULT_COST;
__exp.ASSAULT_STEP = ASSAULT_STEP;
__exp.VILLAGE_COST = VILLAGE_COST;
__exp.VILLAGE_INCOME = VILLAGE_INCOME;
__exp.FORT_COST = FORT_COST;
__exp.FORT_RESIST = FORT_RESIST;
__exp.OWNED_RESIST = OWNED_RESIST;
__exp.FREE_RESIST = FREE_RESIST;
__exp.FIRST_INCOME = FIRST_INCOME;
__exp.PHASES = PHASES;
});

__def("src/engine/rng.js", function (__exp, __req) {
// PRNG Park-Miller (minimal standard). L'état est un entier : sérialisable, rejouable.
const M = 2147483647;
const A = 16807;

function normalizeSeed(seed) {
  const s = Math.abs(Math.floor(Number(seed))) % M;
  return s > 0 ? s : 1; // couvre aussi NaN
}

function createRng(seed = 1) {
  let s = normalizeSeed(seed);
  return {
    get state() {
      return s;
    },
    /** Flottant dans [0, 1). */
    next() {
      s = (s * A) % M;
      return (s - 1) / (M - 1);
    },
    /** Entier dans [0, n). */
    int(n) {
      return Math.floor(this.next() * n);
    },
  };
}

__exp.normalizeSeed = normalizeSeed;
__exp.createRng = createRng;
});

__def("src/engine/hex.js", function (__exp, __req) {
// Grille hexagonale en lignes décalées (« odd-r » : les lignes impaires sont décalées vers la droite).
// Une case est identifiée par son indice i = ligne * nc + colonne.
const EVEN = [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]];
const ODD = [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]];
const memo = new Map();

const toIndex = (nc, c, r) => r * nc + c;
const toCoords = (nc, i) => [i % nc, Math.floor(i / nc)];

/** Les (jusqu'à 6) voisins d'une case, selon la parité de sa ligne. */
function neighborsOf(nc, nl, i) {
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
function neighbors(state, i) {
  const key = `${state.nc}x${state.nl}`;
  let table = memo.get(key);
  if (!table) {
    table = Array.from({ length: state.nc * state.nl }, (_, k) => neighborsOf(state.nc, state.nl, k));
    memo.set(key, table);
  }
  return table[i];
}

__exp.toIndex = toIndex;
__exp.toCoords = toCoords;
__exp.neighborsOf = neighborsOf;
__exp.neighbors = neighbors;
});

__def("src/engine/log.js", function (__exp, __req) {
// Journal d'événements typés : le texte donne toujours la règle et le chiffre.
const fmt = (pct) => String(pct / 100).replace('.', ',');
const event = (state, type, text, data = {}) => ({ type, wave: state.wave, text, ...data });

__exp.fmt = fmt;
__exp.event = event;
});

__def("src/engine/blocks.js", function (__exp, __req) {
const { neighbors } = __req("src/engine/hex.js");
const { CASH_CAP } = __req("src/engine/constants.js");
const { event } = __req("src/engine/log.js");

/** Bloc connecté contenant la case `start` (parcours en largeur). */
function blockFrom(state, start) {
  const owner = state.cells[start].owner;
  const queue = [start];
  const seen = new Set(queue);
  for (let k = 0; k < queue.length; k++) {
    for (const n of neighbors(state, queue[k])) {
      const c = state.cells[n];
      if (!seen.has(n) && !c.hole && c.owner === owner) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return queue;
}

function blocksOf(state, owner) {
  const seen = new Set();
  const out = [];
  state.cells.forEach((c, i) => {
    if (c.owner === owner && !c.hole && !seen.has(i)) {
      const block = blockFrom(state, i);
      block.forEach((x) => seen.add(x));
      out.push(block);
    }
  });
  return out;
}

const capitalOf = (state, block) => {
  const i = block.find((k) => state.cells[k].building === 'capitale');
  return i === undefined ? null : state.cells[i];
};

/** Cases de liaison : points d'articulation du bloc (algorithme de Tarjan). */
function linkCells(state, block) {
  const inBlock = new Set(block);
  const disc = new Map();
  const low = new Map();
  const links = new Set();
  let t = 0;
  const dfs = (u, parent) => {
    disc.set(u, ++t);
    low.set(u, t);
    let children = 0;
    for (const v of neighbors(state, u)) {
      if (!inBlock.has(v)) continue;
      if (!disc.has(v)) {
        children++;
        dfs(v, u);
        low.set(u, Math.min(low.get(u), low.get(v)));
        if (parent !== -1 && low.get(v) >= disc.get(u)) links.add(u);
      } else if (v !== parent) {
        low.set(u, Math.min(low.get(u), disc.get(v)));
      }
    }
    if (parent === -1 && children > 1) links.add(u);
  };
  if (block.length) dfs(block[0], -1);
  return links;
}

function pickCapitalCell(state, block) {
  const inBlock = new Set(block);
  const score = (i) => neighbors(state, i).filter((n) => inBlock.has(n)).length;
  const best = (list) => list.sort((a, b) => score(b) - score(a) || a - b)[0];
  const c = state.cells;
  const free = block.filter((i) => !c[i].building && !c[i].unit);
  if (free.length) return best(free);
  const noBuilding = block.filter((i) => !c[i].building);
  if (noBuilding.length) return best(noBuilding);
  return best(block.slice());
}

/**
 * Regroupement après chaque changement de carte :
 * - bloc d'une seule case : pas de capitale ;
 * - bloc coupé sans capitale : nouvelle capitale à caisse vide ;
 * - deux capitales dans un bloc : une seule reste, caisses fusionnées (plafonnées) ;
 * - ordre sans aucune capitale : éliminé (ses cases redeviennent libres).
 */
function regroup(state, events) {
  for (const owner of state.players) {
    if (state.eliminated[owner]) continue;
    for (const block of blocksOf(state, owner)) {
      const caps = block.filter((i) => state.cells[i].building === 'capitale');
      if (block.length === 1) {
        if (caps.length) {
          const c = state.cells[caps[0]];
          c.building = null;
          c.cash = 0;
          events.push(event(state, 'isolement', `Ordre ${owner} : un bloc d'une seule case ne garde pas de capitale (règle : 2 cases minimum).`, { owner }));
        }
      } else if (caps.length === 0) {
        const i = pickCapitalCell(state, block);
        const c = state.cells[i];
        if (c.building) events.push(event(state, 'coupure', `Ordre ${owner} : un bâtiment (${c.building}) cède la place à la nouvelle capitale.`, { owner, cell: i }));
        c.building = 'capitale';
        c.cash = 0;
        events.push(event(state, 'coupure', `Ordre ${owner} : bloc de ${block.length} cases coupé de sa capitale, nouvelle capitale à caisse vide (0 pièce).`, { owner, cell: i, size: block.length }));
      } else if (caps.length > 1) {
        const total = caps.reduce((s, i) => s + state.cells[i].cash, 0);
        const keep = Math.min(CASH_CAP, total);
        caps.forEach((i, k) => {
          state.cells[i].cash = k === 0 ? keep : 0;
          if (k > 0) state.cells[i].building = null;
        });
        events.push(event(state, 'fusion', `Ordre ${owner} : deux blocs se rejoignent, caisses fusionnées ${total} → ${keep} (plafond ${CASH_CAP}).`, { owner, total, kept: keep }));
      }
    }
    if (!state.cells.some((c) => c.owner === owner && c.building === 'capitale')) {
      state.eliminated[owner] = true;
      state.cells.forEach((c) => {
        if (c.owner === owner) Object.assign(c, { owner: 0, building: null, unit: null, farmOrder: 0, cash: 0 });
      });
      events.push(event(state, 'elimination', `Ordre ${owner} éliminé : plus aucune capitale (bloc de 2 cases minimum).`, { owner }));
    }
  }
}

__exp.blockFrom = blockFrom;
__exp.blocksOf = blocksOf;
__exp.capitalOf = capitalOf;
__exp.linkCells = linkCells;
__exp.regroup = regroup;
});

__def("src/engine/conseil.js", function (__exp, __req) {
// Règles « Conseil » : une bourse par ordre, des assauts et des bâtiments achetés, aucune unité ni bloc.
// Voir l'ADR dans dev/docs/DECISIONS.md. Même contrat que les règles « Blocs » : analyse, apply, endTurn, ranking.
const {
  ASSAULT_COST, ASSAULT_STEP, FIRST_INCOME, FORT_COST, FORT_RESIST, LAST_WAVE, OWNED_RESIST, FREE_RESIST,
  VILLAGE_COST, VILLAGE_INCOME,
} = __req("src/engine/constants.js");
const { neighbors } = __req("src/engine/hex.js");
const { event } = __req("src/engine/log.js");

const no = (reason) => ({ ok: false, reason });
const s = (n) => (n > 1 ? 's' : '');

const isCouncil = (state) => state.rules === 'conseil';

/** Transforme un départ (« Bases » ou « Répartition ») : ni capitale, ni unité, ni caisse par case. */
function setupCouncil(state) {
  for (const c of state.cells) Object.assign(c, { building: null, unit: null, cash: 0 });
  state.purse[1] = turnIncome(state, 1);
}

/** Points à retirer avant la prise : la valeur de la case, moins l'usure des assauts déjà subis. */
function resistanceOf(state, i) {
  const c = state.cells[i];
  return (c.owner ? OWNED_RESIST : FREE_RESIST) + (c.building === 'fort' ? FORT_RESIST : 0) - c.wear;
}

/** Prix du prochain assaut du tour : 1 pièce, puis une de plus tous les 4 assauts. */
const assaultCost = (state) => ASSAULT_COST + Math.floor(state.assaults / ASSAULT_STEP);

const councilCosts = (state) => ({ assault: assaultCost(state), village: VILLAGE_COST, fort: FORT_COST });

/** Revenu par vague : une pièce par case, deux de plus par village. */
const incomeOf = (state, owner) =>
  state.cells.reduce((sum, c) => sum + (c.owner === owner && !c.hole ? 1 + (c.building === 'village' ? VILLAGE_INCOME : 0) : 0), 0);

/** Revenu réellement versé : à la vague 1, les premiers à jouer touchent moins (40 % pour l'ordre 1, 100 % pour le dernier). */
function turnIncome(state, owner) {
  const full = incomeOf(state, owner);
  if (state.wave > 1) return full;
  const share = FIRST_INCOME + ((100 - FIRST_INCOME) * (owner - 1)) / (state.players.length - 1);
  return Math.ceil((full * Math.round(share)) / 100);
}

function analyseCouncil(state, player, { type, cell }) {
  if (state.over) return no('La partie est terminée.');
  if (state.eliminated[player]) return no(`L'ordre ${player} est éliminé.`);
  if (state.current !== player) return no(`Ce n'est pas le tour de l'ordre ${player} (tour de l'ordre ${state.current}).`);
  const c = state.cells[cell];
  if (!c || c.hole) return no('Case inexistante (trou).');
  const cost = councilCosts(state)[type];
  if (cost === undefined) return no(`Action inconnue : ${type}.`);
  const purse = state.purse[player];
  if (type === 'assault') {
    if (c.owner === player) return no('Cette case est déjà à vous : un assaut vise une case voisine.');
    if (!neighbors(state, cell).some((n) => state.cells[n].owner === player)) return no('La cible doit toucher une de vos cases.');
    if (purse < cost) return no(`Assaut : ${cost} pièce${s(cost)}, bourse ${purse}.`);
    return { ok: true, cost };
  }
  if (c.owner !== player) return no('On ne bâtit que sur ses propres cases.');
  if (c.building) return no(`Case occupée par un bâtiment (${c.building}).`);
  if (purse < cost) return no(`${type === 'fort' ? 'Fort' : 'Village'} : ${cost} pièces, bourse ${purse}.`);
  return { ok: true, cost };
}

/** Applique une action sur l'état lui-même (l'IA enchaîne ainsi ses actions sans tout recopier). */
function performCouncil(state, player, action, events) {
  const check = analyseCouncil(state, player, action);
  if (!check.ok) return check;
  const c = state.cells[action.cell];
  state.purse[player] -= check.cost;
  const paid = `−${check.cost} pièce${s(check.cost)} (bourse ${state.purse[player]})`;
  if (action.type !== 'assault') {
    c.building = action.type;
    events.push(event(state, action.type, action.type === 'fort'
      ? `Fort : ${paid}, résistance ${resistanceOf(state, action.cell)}.`
      : `Village : ${paid}, +${VILLAGE_INCOME} pièces par vague.`, { player, cell: action.cell }));
    return check;
  }
  state.assaults++;
  c.wear++;
  const left = resistanceOf(state, action.cell);
  if (left > 0) {
    events.push(event(state, 'assaut', `Assaut : ${paid}, il reste ${left} point${s(left)} de résistance.`, { player, victim: c.owner, cell: action.cell }));
    return check;
  }
  const victim = c.owner;
  c.owner = player;
  c.wear = 0;
  if (c.building === 'fort') c.building = null; // un village reste debout
  events.push(event(state, 'prise', `L'ordre ${player} prend une case ${victim ? `de l'ordre ${victim}` : 'libre'}${c.building ? ' et son village' : ''} : ${paid}.`, { player, victim, cell: action.cell }));
  if (victim && !state.cells.some((x) => x.owner === victim)) {
    state.eliminated[victim] = true;
    events.push(event(state, 'elimination', `Ordre ${victim} éliminé : plus aucune case.`, { owner: victim }));
    if (state.players.filter((p) => !state.eliminated[p]).length <= 1) finishCouncil(state, events, 'dernier ordre en vie');
  }
  return check;
}

function applyCouncil(state0, player, action) {
  const state = structuredClone(state0);
  const events = [];
  const r = performCouncil(state, player, action, events);
  if (!r.ok) return { ok: false, reason: r.reason, state: state0, events: [event(state0, 'refus', r.reason, { player, action })] };
  return { ok: true, state, events };
}

/** Classement : survie, cases, revenu, puis ordre de jeu inversé. */
function rankingCouncil(state) {
  const rows = state.players.map((owner) => ({
    owner,
    alive: !state.eliminated[owner],
    cells: state.cells.filter((c) => c.owner === owner).length,
    net: incomeOf(state, owner),
  }));
  return rows.sort((a, b) => b.alive - a.alive || b.cells - a.cells || b.net - a.net || b.owner - a.owner);
}

function finishCouncil(state, events, reason) {
  const ranking = rankingCouncil(state);
  state.over = { reason, winner: ranking[0].owner, ranking };
  events.push(event(state, 'fin', `Fin de partie (${reason}) : l'ordre ${ranking[0].owner} l'emporte (${ranking[0].cells} cases).`, { winner: ranking[0].owner }));
}

/** Passe au joueur suivant (ou à la vague suivante) et lui verse son revenu. */
function endTurnCouncil(state0) {
  if (state0.over) return { ok: false, reason: 'La partie est terminée.', state: state0, events: [] };
  const state = structuredClone(state0);
  const events = [];
  const alive = state.players.filter((p) => !state.eliminated[p]);
  const next = alive.find((p) => p > state.current);
  if (!next && state.wave === LAST_WAVE) finishCouncil(state, events, 'dernière vague terminée');
  else {
    if (!next) {
      state.wave++;
      events.push(event(state, 'vague', `Vague ${state.wave} sur ${LAST_WAVE}.`));
    }
    state.current = next ?? alive[0];
    state.assaults = 0;
    const income = turnIncome(state, state.current);
    state.purse[state.current] += income;
    events.push(event(state, 'bilan', `Revenu : +${income} pièce${s(income)}, bourse ${state.purse[state.current]}.`, { owner: state.current, income }));
  }
  return { ok: true, state, events };
}

__exp.isCouncil = isCouncil;
__exp.setupCouncil = setupCouncil;
__exp.resistanceOf = resistanceOf;
__exp.assaultCost = assaultCost;
__exp.councilCosts = councilCosts;
__exp.incomeOf = incomeOf;
__exp.analyseCouncil = analyseCouncil;
__exp.performCouncil = performCouncil;
__exp.applyCouncil = applyCouncil;
__exp.rankingCouncil = rankingCouncil;
__exp.endTurnCouncil = endTurnCouncil;
});

__def("src/engine/state.js", function (__exp, __req) {
const { createRng } = __req("src/engine/rng.js");
const { neighbors, toIndex } = __req("src/engine/hex.js");
const { blocksOf, capitalOf, regroup } = __req("src/engine/blocks.js");
const { START_CASH, MIN_PLAYERS, MAX_PLAYERS, MODES, RULES } = __req("src/engine/constants.js");
const { setupCouncil } = __req("src/engine/conseil.js");

const newCell = () => ({ hole: false, owner: 0, building: null, unit: null, farmOrder: 0, cash: 0, wear: 0 });

/** Version du format d'état ; un état d'une autre version est refusé. */
const STATE_VERSION = 2;

/** État vide (toutes les cases libres), utile aux tests et au générateur. */
function emptyState(nc, nl, seed = 1, players = 4) {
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
const modeOf = (state) => state.mode ?? 'classique';

const clone = (state) => structuredClone(state);
const serialize = (state) => JSON.stringify(state);

/**
 * Positions des capitales, à une case du bord. Deux ordres : coins opposés ; quatre : les coins ; six : les coins
 * et les milieux des grands côtés ; sinon, réparties à intervalles réguliers sur le tour de la carte.
 */
function baseCells(nc, nl, players = 4) {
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
function createGame({ rules = 'blocs', ...options } = {}) {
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

__exp.newCell = newCell;
__exp.STATE_VERSION = STATE_VERSION;
__exp.emptyState = emptyState;
__exp.modeOf = modeOf;
__exp.clone = clone;
__exp.serialize = serialize;
__exp.baseCells = baseCells;
__exp.createGame = createGame;
});

__def("src/engine/cycle-data.js", function (__exp, __req) {
const { PHASES, CASCADE_UPKEEP } = __req("src/engine/constants.js");

const phaseOf = (wave) => PHASES.find((p) => wave >= p.from && wave <= p.to);

/** Multiplicateurs réellement appliqués (en %) : la cascade impose l'entretien ×1,50. */
const multipliers = (state) => {
  const p = phaseOf(state.wave);
  return { upkeep: state.cascade > 0 ? CASCADE_UPKEEP : p.upkeep, defense: p.defense };
};

__exp.phaseOf = phaseOf;
__exp.multipliers = multipliers;
});

__def("src/engine/economy.js", function (__exp, __req) {
const { blocksOf, capitalOf, regroup } = __req("src/engine/blocks.js");
const {
  CASH_CAP, UNIT_UPKEEP, TOWER_UPKEEP, FARM_INCOME, FARM_BASE_COST, FARM_COST_STEP,
  TOWER_BASE_COST, TOWER_COST_STEP, TOWER_CELLS_PER,
} = __req("src/engine/constants.js");
const { multipliers } = __req("src/engine/cycle-data.js");
const { event, fmt } = __req("src/engine/log.js");

/** Entretien total arrondi une seule fois au plafond : max(0, ceil(base × m)). `pct` est en pourcentage. */
const upkeepOf = (base, pct) => Math.max(0, Math.floor((base * pct + 99) / 100));

function blockStats(state, block) {
  let farms = 0;
  let towers = 0;
  let base = 0;
  for (const i of block) {
    const c = state.cells[i];
    if (c.building === 'ferme') farms++;
    if (c.building === 'tour') {
      towers++;
      base += TOWER_UPKEEP;
    }
    if (c.unit) base += UNIT_UPKEEP[c.unit.rank];
  }
  const hasCapital = block.length >= 2 && capitalOf(state, block) !== null;
  return { size: block.length, farms, towers, base, income: hasCapital ? block.length + FARM_INCOME * farms : 0, hasCapital };
}

const farmCost = (state, owner) =>
  FARM_BASE_COST + FARM_COST_STEP * state.cells.filter((c) => c.owner === owner && c.building === 'ferme').length;
const towerCost = (state, block) => TOWER_BASE_COST + TOWER_COST_STEP * blockStats(state, block).towers;
const towerLimit = (block) => Math.floor(block.length / TOWER_CELLS_PER);

/** Éléments purgeables d'un bloc, dans l'ordre : unités (plus fort entretien), fermes (plus récentes), tours. */
function purgeOrder(state, block) {
  const c = state.cells;
  const units = block.filter((i) => c[i].unit).sort((a, b) => c[b].unit.rank - c[a].unit.rank || a - b).map((i) => ({ i, kind: 'unité' }));
  const farms = block.filter((i) => c[i].building === 'ferme').sort((a, b) => c[b].farmOrder - c[a].farmOrder).map((i) => ({ i, kind: 'ferme' }));
  const towers = block.filter((i) => c[i].building === 'tour').sort((a, b) => b - a).map((i) => ({ i, kind: 'tour' }));
  return [...units, ...farms, ...towers];
}

function purge(state, item) {
  const c = state.cells[item.i];
  if (item.kind === 'unité') c.unit = null;
  else {
    c.building = null;
    c.farmOrder = 0;
  }
}

/**
 * Bilan de fin de tour d'un ordre, bloc par bloc : encaisser, payer, déficit → caisse à 0 et purge.
 * Hors cascade : une unité (la plus haute d'abord). En cascade : 1 élément au tour 1, 2 ensuite, sans remboursement.
 * Un bloc d'une seule case ne rapporte rien et ses unités désertent.
 */
function settle(state, owner, events) {
  regroup(state, events);
  if (state.eliminated[owner]) return;
  const pct = multipliers(state).upkeep;
  let deficit = false;
  for (const block of blocksOf(state, owner)) {
    if (block.length === 1) {
      const c = state.cells[block[0]];
      if (c.unit) {
        events.push(event(state, 'desertion', `Ordre ${owner} : l'unité de rang ${c.unit.rank} d'un bloc sans capitale déserte (bloc de 1 case).`, { owner, cell: block[0] }));
        c.unit = null;
      }
      continue;
    }
    const cap = capitalOf(state, block);
    const st = blockStats(state, block);
    const due = upkeepOf(st.base, pct);
    const total = cap.cash + st.income;
    if (total >= due) {
      const before = cap.cash;
      cap.cash = Math.min(CASH_CAP, total - due);
      events.push(event(state, 'bilan', `Ordre ${owner}, bloc de ${st.size} cases : revenu +${st.income}, entretien ${st.base} × ${fmt(pct)} = ${due} (arrondi au plafond), caisse ${before} → ${cap.cash} (plafond ${CASH_CAP}).`, { owner, income: st.income, due, cash: cap.cash }));
      continue;
    }
    deficit = true;
    cap.cash = 0;
    const n = state.cascade > 0 ? (state.cascade === 1 ? 1 : 2) : 1;
    const items = purgeOrder(state, block).filter((it) => state.cascade > 0 || it.kind === 'unité').slice(0, n);
    items.forEach((it) => purge(state, it));
    const what = items.length ? items.map((it) => `${it.kind} (case ${it.i})`).join(', ') : 'rien à purger';
    events.push(event(state, state.cascade > 0 ? 'cascade' : 'faillite', `Ordre ${owner}, bloc de ${st.size} cases : entretien ${due} (${st.base} × ${fmt(pct)}) > caisse + revenu ${total} ; caisse à 0, purge de ${n} élément${n > 1 ? 's' : ''} : ${what}.`, { owner, due, total, purged: items.map((it) => it.i) }));
  }
  state.insolvent[owner] = deficit;
}

__exp.upkeepOf = upkeepOf;
__exp.blockStats = blockStats;
__exp.farmCost = farmCost;
__exp.towerCost = towerCost;
__exp.towerLimit = towerLimit;
__exp.purgeOrder = purgeOrder;
__exp.settle = settle;
});

__def("src/engine/cycle.js", function (__exp, __req) {
const { blocksOf, regroup } = __req("src/engine/blocks.js");
const { blockStats, settle, upkeepOf } = __req("src/engine/economy.js");
const { multipliers, phaseOf } = __req("src/engine/cycle-data.js");
const { LAST_WAVE, CASCADE_TURNS } = __req("src/engine/constants.js");
const { clone } = __req("src/engine/state.js");
const { event, fmt } = __req("src/engine/log.js");



const activeOrders = (state) => state.players.filter((p) => !state.eliminated[p]);

/** Réveil : les unités du joueur courant peuvent de nouveau attaquer. */
function wake(state) {
  for (const c of state.cells) if (c.owner === state.current && c.unit) c.unit.attacked = false;
}

/** Classement : survie (capitale et solvabilité), cases, revenu net, puis ordre de jeu inversé. */
function ranking(state) {
  const pct = multipliers(state).upkeep;
  const rows = state.players.map((owner) => {
    const blocks = state.eliminated[owner] ? [] : blocksOf(state, owner);
    const net = blocks.reduce((s, b) => {
      const st = blockStats(state, b);
      return s + st.income - upkeepOf(st.base, pct);
    }, 0);
    return {
      owner,
      alive: !state.eliminated[owner],
      solvent: !state.insolvent[owner],
      cells: state.cells.filter((c) => c.owner === owner && !c.hole).length,
      net,
    };
  });
  const key = (r) => [r.alive ? 1 : 0, r.solvent ? 1 : 0, r.cells, r.net, r.owner];
  return rows.sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
    return 0;
  });
}

function finish(state, events, reason) {
  const rank = ranking(state);
  state.over = { reason, winner: rank[0].owner, ranking: rank };
  events.push(event(state, 'fin', `Fin de partie (${reason}) : l'ordre ${rank[0].owner} l'emporte (cases ${rank[0].cells}, revenu net ${rank[0].net}).`, { winner: rank[0].owner }));
}

/** Arrêt immédiat s'il ne reste qu'un ordre actif. */
function checkEnd(state, events) {
  if (!state.over && activeOrders(state).length <= 1) finish(state, events, 'dernier ordre en vie');
}

const cascadeText = (n) =>
  `Cascade, tour ${n} sur ${CASCADE_TURNS} : entretien ×1,5, purge de ${n === 1 ? 1 : 2} élément${n === 1 ? '' : 's'} par bloc en déficit.`;

function nextWave(state, events) {
  const before = phaseOf(state.wave).name;
  state.wave++;
  const after = phaseOf(state.wave);
  events.push(event(state, 'vague', `Vague ${state.wave} sur ${LAST_WAVE}.`));
  if (after.name !== before) {
    events.push(event(state, 'phase', `${after.name} : entretien ×${fmt(after.upkeep)}, défense ×${fmt(after.defense)}.`));
  }
  if (state.wave === LAST_WAVE) {
    state.cascade = 1;
    events.push(event(state, 'cascade', cascadeText(1)));
  }
}

/** Termine le tour du joueur courant : bilan, puis joueur suivant ou vague suivante. */
function endTurn(state0) {
  if (state0.over) return { ok: false, reason: 'La partie est terminée.', state: state0, events: [] };
  const state = clone(state0);
  const events = [];
  settle(state, state.current, events);
  regroup(state, events);
  checkEnd(state, events);
  if (!state.over) {
    const next = state.players.find((p) => p > state.current && !state.eliminated[p]);
    if (next) state.current = next;
    else {
      if (state.wave < LAST_WAVE) nextWave(state, events);
      else if (state.cascade >= CASCADE_TURNS) finish(state, events, 'cascade terminée');
      else {
        state.cascade++;
        events.push(event(state, 'cascade', cascadeText(state.cascade)));
      }
      if (!state.over) state.current = activeOrders(state)[0];
    }
    if (!state.over) wake(state);
  }
  return { ok: true, state, events };
}

__exp.phaseOf = phaseOf;
__exp.multipliers = multipliers;
__exp.wake = wake;
__exp.ranking = ranking;
__exp.finish = finish;
__exp.checkEnd = checkEnd;
__exp.endTurn = endTurn;
});

__def("src/engine/actions.js", function (__exp, __req) {
const { blockFrom, regroup } = __req("src/engine/blocks.js");
const { neighbors } = __req("src/engine/hex.js");
const { blockStats, farmCost, towerCost, towerLimit } = __req("src/engine/economy.js");
const { checkEnd, endTurn, multipliers } = __req("src/engine/cycle.js");
const { clone } = __req("src/engine/state.js");
const { event, fmt } = __req("src/engine/log.js");
const {
  RECRUIT_COST, MAX_RANK, TOWER_DEFENSE, CAPITAL_DEFENSE, UNIT_NAMES,
} = __req("src/engine/constants.js");



/** Défense d'une case en pourcentage (×100) : max sur la case et ses voisines alliées, × coefficient de vague. */
function defenseOf(state, i) {
  const owner = state.cells[i].owner;
  if (!owner) return 0;
  let best = 0;
  for (const k of [i, ...neighbors(state, i)]) {
    const c = state.cells[k];
    if (c.hole || c.owner !== owner) continue;
    let v = c.unit ? c.unit.rank : 0;
    if (c.building === 'capitale') v = Math.max(v, CAPITAL_DEFENSE);
    if (c.building === 'tour') v = Math.max(v, TOWER_DEFENSE);
    best = Math.max(best, v);
  }
  return best * multipliers(state).defense;
}

const no = (reason) => ({ ok: false, reason });
const capitalCell = (state, block) => state.cells[block.find((i) => state.cells[i].building === 'capitale')];

function common(state, player, cell) {
  if (state.over) return no('La partie est terminée.');
  if (state.eliminated[player]) return no(`L'ordre ${player} est éliminé.`);
  if (state.current !== player) return no(`Ce n'est pas le tour de l'ordre ${player} (tour de l'ordre ${state.current}).`);
  const c = state.cells[cell];
  if (!c || c.hole) return no('Case inexistante (trou).');
  return null;
}

/** Valide une action : renvoie `{ ok: true, ... }` ou `{ ok: false, reason }` (règle et chiffre). */
function analyse(state, player, action) {
  if (action.type === 'move') return analyseMove(state, player, action);
  const bad = common(state, player, action.cell);
  if (bad) return bad;
  const c = state.cells[action.cell];
  if (c.owner !== player) return no(`La case ${action.cell} n'appartient pas à l'ordre ${player}.`);
  const block = blockFrom(state, action.cell);
  const st = blockStats(state, block);
  if (!st.hasCapital) return no(`Bloc de ${st.size} case(s) sans capitale (2 cases minimum) : aucune caisse.`);
  const cash = capitalCell(state, block).cash;

  if (action.type === 'recruit') {
    if (c.building) return no(`Case occupée par un bâtiment (${c.building}) : on ne recrute que sur une case sans bâtiment.`);
    if (c.unit && c.unit.rank >= MAX_RANK) return no(`Rang maximum atteint (${MAX_RANK}) : renfort impossible.`);
    if (cash < RECRUIT_COST) return no(`Recrue : ${RECRUIT_COST} pièces, caisse du bloc ${cash}.`);
    return { ok: true, cost: RECRUIT_COST, block };
  }
  if (c.building || c.unit) return no('Case occupée : il faut une case vide.');
  if (action.type === 'farm') {
    const touches = neighbors(state, action.cell).some((n) => state.cells[n].owner === player && ['capitale', 'ferme'].includes(state.cells[n].building));
    if (!touches) return no('Une ferme doit toucher la capitale ou une autre ferme.');
    const cost = farmCost(state, player);
    if (cash < cost) return no(`Ferme : ${cost} pièces (12 + 4 par ferme déjà construite), caisse du bloc ${cash}.`);
    return { ok: true, cost, block };
  }
  if (action.type === 'tower') {
    if (st.towers + 1 > towerLimit(block)) return no(`Tour : au plus 1 par tranche de 4 cases (bloc de ${st.size} cases, ${st.towers} tour(s), limite ${towerLimit(block)}).`);
    if (neighbors(state, action.cell).some((n) => state.cells[n].building === 'tour')) return no('Jamais deux tours adjacentes.');
    const cost = towerCost(state, block);
    if (cash < cost) return no(`Tour : ${cost} pièces (15 + 5 par tour du bloc), caisse du bloc ${cash}.`);
    return { ok: true, cost, block };
  }
  return no(`Action inconnue : ${action.type}.`);
}

function analyseMove(state, player, { from, to }) {
  const bad = common(state, player, from) || common(state, player, to);
  if (bad) return bad;
  const a = state.cells[from];
  const b = state.cells[to];
  if (a.owner !== player || !a.unit) return no(`Aucune unité de l'ordre ${player} sur la case ${from}.`);
  if (from === to) return no('Départ et arrivée identiques.');
  if (a.unit.attacked) return no('Cette unité a déjà attaqué ce tour (une attaque par tour).');
  const block = blockFrom(state, from);
  if (b.owner === player) {
    if (!block.includes(to)) return no('Déplacement libre seulement à l\'intérieur du bloc.');
    if (b.building) return no(`Case occupée par un bâtiment (${b.building}).`);
    if (b.unit) {
      const sum = a.unit.rank + b.unit.rank;
      if (sum > MAX_RANK) return no(`Fusion impossible : rang ${a.unit.rank} + ${b.unit.rank} = ${sum} > ${MAX_RANK} (rang maximum).`);
      return { ok: true, kind: 'fusion', rank: sum };
    }
    return { ok: true, kind: 'move' };
  }
  if (!block.some((k) => neighbors(state, k).includes(to))) return no('La cible doit toucher le bloc de l\'unité.');
  const def = defenseOf(state, to);
  if (a.unit.rank * 100 <= def) {
    return no(`Force ${a.unit.rank} ≤ défense ${fmt(def)} : la prise exige une force strictement supérieure.`);
  }
  return { ok: true, kind: 'attack', defense: def };
}

/** Applique une action valide et renvoie le nouvel état (l'ancien n'est jamais modifié). */
function apply(state0, player, action) {
  const check = analyse(state0, player, action);
  if (!check.ok) {
    const ev = event(state0, 'refus', check.reason, { player, action });
    return { ok: false, reason: check.reason, state: state0, events: [ev] };
  }
  const state = clone(state0);
  const events = [];
  const cells = state.cells;
  if (action.type === 'move') {
    const a = cells[action.from];
    const b = cells[action.to];
    const unit = a.unit;
    if (check.kind === 'fusion') {
      b.unit = { rank: check.rank, attacked: unit.attacked || b.unit.attacked };
      a.unit = null;
      events.push(event(state, 'fusion', `Fusion en case ${action.to} : rang ${unit.rank} + ${cells[action.to].unit.rank - unit.rank} = ${check.rank} (maximum ${MAX_RANK}).`, { player }));
    } else if (check.kind === 'move') {
      b.unit = unit;
      a.unit = null;
      events.push(event(state, 'deplacement', `Déplacement libre de la case ${action.from} à ${action.to} dans le bloc.`, { player }));
    } else {
      const victim = b.owner;
      a.unit = null;
      b.owner = player;
      b.building = null;
      b.farmOrder = 0;
      b.cash = 0;
      b.unit = { rank: unit.rank, attacked: true };
      events.push(event(state, 'prise', `${UNIT_NAMES[unit.rank]} (force ${unit.rank}) prend la case ${action.to}${victim ? ` de l'ordre ${victim}` : ' libre'} : défense ${fmt(check.defense)} < ${unit.rank}.`, { player, victim, cell: action.to }));
    }
  } else {
    const cap = capitalCell(state, check.block);
    cap.cash -= check.cost;
    const c = cells[action.cell];
    if (action.type === 'recruit') {
      c.unit = c.unit ? { rank: c.unit.rank + 1, attacked: c.unit.attacked } : { rank: 1, attacked: false };
      events.push(event(state, 'recrue', `Recrue : −${RECRUIT_COST} pièces (caisse ${cap.cash + check.cost} → ${cap.cash}), rang ${c.unit.rank} en case ${action.cell}.`, { player }));
    } else if (action.type === 'farm') {
      c.building = 'ferme';
      c.farmOrder = ++state.farmSeq[player];
      events.push(event(state, 'ferme', `Ferme n°${c.farmOrder} : −${check.cost} pièces (12 + 4 par ferme existante), +4 de revenu par tour.`, { player }));
    } else {
      c.building = 'tour';
      events.push(event(state, 'tour', `Tour : −${check.cost} pièces (15 + 5 par tour du bloc), défense ${TOWER_DEFENSE} sur la case et ses voisines.`, { player }));
    }
  }
  const before = events.length;
  regroup(state, events);
  for (const e of events.slice(before)) if (e.type === 'coupure') e.text = `Coupure : ${e.text}`;
  checkEnd(state, events);
  return { ok: true, state, events };
}

__exp.endTurn = endTurn;
__exp.defenseOf = defenseOf;
__exp.analyse = analyse;
__exp.apply = apply;
});

__def("src/engine/rules.js", function (__exp, __req) {
// Aiguillage : chaque partie suit le jeu de règles inscrit dans son état (`state.rules`).
const { analyse: analyseBlocks, apply: applyBlocks, endTurn: endTurnBlocks } = __req("src/engine/actions.js");
const { ranking: rankingBlocks } = __req("src/engine/cycle.js");
const { analyseCouncil, applyCouncil, endTurnCouncil, isCouncil, rankingCouncil } = __req("src/engine/conseil.js");

const analyse = (state, player, action) => (isCouncil(state) ? analyseCouncil : analyseBlocks)(state, player, action);
const apply = (state, player, action) => (isCouncil(state) ? applyCouncil : applyBlocks)(state, player, action);
const endTurn = (state) => (isCouncil(state) ? endTurnCouncil : endTurnBlocks)(state);
const ranking = (state) => (isCouncil(state) ? rankingCouncil : rankingBlocks)(state);

__exp.analyse = analyse;
__exp.apply = apply;
__exp.endTurn = endTurn;
__exp.ranking = ranking;
});

__def("src/engine/index.js", function (__exp, __req) {
// Moteur de jeu : règles pures, sans DOM ni rendu. État sérialisable, fonctions état → nouvel état.
const VERSION = '0.1.0';
Object.assign(__exp, __req("src/engine/constants.js"));
{ const __m = __req("src/engine/rng.js"); __exp.createRng = __m.createRng; }
{ const __m = __req("src/engine/hex.js"); __exp.neighborsOf = __m.neighborsOf; __exp.neighbors = __m.neighbors; __exp.toIndex = __m.toIndex; __exp.toCoords = __m.toCoords; }
{ const __m = __req("src/engine/state.js"); __exp.createGame = __m.createGame; __exp.emptyState = __m.emptyState; __exp.STATE_VERSION = __m.STATE_VERSION; __exp.clone = __m.clone; __exp.serialize = __m.serialize; __exp.baseCells = __m.baseCells; __exp.modeOf = __m.modeOf; }
{ const __m = __req("src/engine/blocks.js"); __exp.blockFrom = __m.blockFrom; __exp.blocksOf = __m.blocksOf; __exp.capitalOf = __m.capitalOf; __exp.linkCells = __m.linkCells; __exp.regroup = __m.regroup; }
{ const __m = __req("src/engine/economy.js"); __exp.blockStats = __m.blockStats; __exp.upkeepOf = __m.upkeepOf; __exp.farmCost = __m.farmCost; __exp.towerCost = __m.towerCost; __exp.towerLimit = __m.towerLimit; __exp.purgeOrder = __m.purgeOrder; __exp.settle = __m.settle; }
{ const __m = __req("src/engine/cycle.js"); __exp.phaseOf = __m.phaseOf; __exp.multipliers = __m.multipliers; __exp.checkEnd = __m.checkEnd; __exp.wake = __m.wake; }
{ const __m = __req("src/engine/log.js"); __exp.fmt = __m.fmt; }
{ const __m = __req("src/engine/actions.js"); __exp.defenseOf = __m.defenseOf; }
{ const __m = __req("src/engine/conseil.js"); __exp.isCouncil = __m.isCouncil; __exp.resistanceOf = __m.resistanceOf; __exp.councilCosts = __m.councilCosts; __exp.incomeOf = __m.incomeOf; __exp.performCouncil = __m.performCouncil; }
{ const __m = __req("src/engine/rules.js"); __exp.analyse = __m.analyse; __exp.apply = __m.apply; __exp.endTurn = __m.endTurn; __exp.ranking = __m.ranking; }

__exp.VERSION = VERSION;
});

__def("src/ai/levels.js", function (__exp, __req) {
// Niveaux de difficulté. `caution` : part maximale (en %) de l'entretien dans le revenu d'un bloc après une recrue,
// en phase 1 puis ensuite. `farmRatio` : au-delà de ce ratio entretien / revenu (en %), l'IA construit une ferme.
const LEVELS = {
  facile: { caution: [35, 45], linkWeight: 0, maxRecruits: 1, farmRatio: 40 },
  normal: { caution: [45, 60], linkWeight: 1, maxRecruits: 2, farmRatio: 30 },
  difficile: { caution: [50, 65], linkWeight: 1.5, maxRecruits: 3, farmRatio: 25 },
};
const DEFAULT_LEVEL = 'normal';

__exp.LEVELS = LEVELS;
__exp.DEFAULT_LEVEL = DEFAULT_LEVEL;
});

__def("src/ai/conseil.js", function (__exp, __req) {
// IA des règles « Conseil » : prendre les cases libres, bâtir des villages à l'abri, des forts au front, puis attaquer.
const { neighbors, createRng, endTurn, resistanceOf, councilCosts, performCouncil, LAST_WAVE } = __req("src/engine/index.js");

// `cheap` : prix d'assaut jusqu'auquel elle attaque avant de bâtir. `villages` : part (en %) du reste mise en villages.
// `spend` : part (en %) de la bourse qu'elle ose dépenser. `noise` : hésitation au choix des cibles (0 = la meilleure).
const COUNCIL_LEVELS = {
  facile: { cheap: 1, villages: 50, spend: 50, forts: false, noise: 4 },
  normal: { cheap: 1, villages: 50, spend: 80, forts: true, noise: 2 },
  difficile: { cheap: 2, villages: 100, spend: 100, forts: true, noise: 0.3 },
};
const LAST_VILLAGE_WAVE = 18; // ensuite un village n'a plus le temps de servir
const FORT_FROM_WAVE = 4;
const FORT_PURSE = 9; // garde de quoi attaquer après le fort

/** Joue le tour complet du joueur courant, puis le termine. */
function playCouncilTurn(state0, level) {
  const cfg = typeof level === 'string' ? COUNCIL_LEVELS[level] : level;
  if (!cfg) throw new Error(`Niveau inconnu : ${level}`);
  const state = structuredClone(state0);
  const player = state.current;
  const rng = createRng(state.rng);
  const events = [];
  const { cells } = state;
  const saved = state.wave < LAST_WAVE ? Math.floor((state.purse[player] * (100 - cfg.spend)) / 100) : 0;
  const purse = () => state.purse[player] - saved;
  const mine = () => cells.flatMap((c, i) => (c.owner === player ? [i] : []));
  const foes = (i) => neighbors(state, i).filter((n) => cells[n].owner && cells[n].owner !== player).length;
  const allies = (i) => neighbors(state, i).filter((n) => cells[n].owner === player).length;
  const act = (type, cell) => performCouncil(state, player, { type, cell }, events).ok;

  /** Meilleure cible au contact : peu résistante, précieuse, bien entourée par nos cases. */
  const target = (accept) => {
    let best = null;
    const front = new Set(mine().flatMap((i) => neighbors(state, i)));
    for (const i of front) {
      const c = cells[i];
      if (c.hole || c.owner === player || !accept(c)) continue;
      const score = (c.building === 'village' ? 0.6 : 0) + 0.15 * allies(i) - resistanceOf(state, i) + rng.next() * cfg.noise;
      if (!best || score > best.score) best = { i, score };
    }
    return best?.i;
  };
  /** Enchaîne les prises tant qu'un assaut coûte au plus `maxCost`. */
  const conquer = (accept, maxCost) => {
    const affordable = () => councilCosts(state).assault <= Math.min(maxCost, purse());
    while (!state.over && affordable()) {
      const i = target(accept);
      if (i === undefined) return;
      while (cells[i].owner !== player && affordable() && act('assault', i));
    }
  };
  const empty = () => mine().filter((i) => !cells[i].building);

  // Un assaut bon marché rapporte plus qu'un village ; au-delà de `cheap`, c'est l'inverse.
  conquer((c) => !c.owner, cfg.cheap);
  conquer(() => true, cfg.cheap);
  if (state.wave <= LAST_VILLAGE_WAVE) {
    let budget = Math.floor((purse() * cfg.villages) / 100);
    for (const i of empty().filter((k) => !foes(k)).sort((x, y) => allies(y) - allies(x) || x - y)) {
      if (budget < councilCosts(state).village || purse() < councilCosts(state).village || !act('village', i)) break;
      budget -= councilCosts(state).village;
    }
  }
  if (cfg.forts && state.wave >= FORT_FROM_WAVE && purse() >= FORT_PURSE) {
    const spot = empty().filter((i) => foes(i) >= 2).sort((x, y) => foes(y) - foes(x) || x - y)[0];
    if (spot !== undefined) act('fort', spot);
  }
  conquer(() => true, Infinity);

  state.rng = rng.state;
  if (state.over) return { state, events };
  const end = endTurn(state);
  return { state: end.state, events: [...events, ...end.events] };
}

__exp.playCouncilTurn = playCouncilTurn;
});

__def("src/ai/index.js", function (__exp, __req) {
// IA : décide les actions d'un ordre à partir de l'état (déterministe : l'aléa vient de `state.rng`).
const {
  analyse, apply, endTurn, blocksOf, blockFrom, blockStats, capitalOf, linkCells, neighbors,
  upkeepOf, multipliers, defenseOf, createRng, clone, modeOf, isCouncil, UNIT_UPKEEP, RECRUIT_COST,
} = __req("src/engine/index.js");
const { LEVELS, DEFAULT_LEVEL } = __req("src/ai/levels.js");
const { playCouncilTurn } = __req("src/ai/conseil.js");



const MAX_STEPS = 200;

const isFront = (state, i, player) =>
  neighbors(state, i).some((n) => !state.cells[n].hole && state.cells[n].owner !== player);
const enemyNeighbors = (state, i, player) =>
  neighbors(state, i).filter((n) => !state.cells[n].hole && state.cells[n].owner !== player).length;
const isEmpty = (c) => !c.building && !c.unit;

/** Cases ennemies ou libres qui touchent le bloc. */
function borderOf(state, block, player) {
  const out = new Set();
  for (const i of block) for (const n of neighbors(state, i)) if (!state.cells[n].hole && state.cells[n].owner !== player) out.add(n);
  return [...out];
}

function targetScore(state, t, unit, level, rng) {
  const c = state.cells[t];
  let s = c.owner ? 10 : 2;
  if (c.building === 'capitale') s += 100;
  else if (c.building === 'ferme') s += 40;
  else if (c.building === 'tour') s += 25;
  if (c.owner && linkCells(state, blockFrom(state, t)).has(t)) s += 30 * level.linkWeight;
  if (c.unit) s += 3 * c.unit.rank;
  s += neighbors(state, t).filter((n) => state.cells[n].owner === state.current).length;
  s -= 0.5 * unit.rank; // à score égal, la plus faible unité capable de prendre
  return s + rng.next() * 0.01;
}

function bestAttack(state, player, level, rng) {
  let best = null;
  for (const block of blocksOf(state, player)) {
    if (block.length < 2) continue;
    const border = borderOf(state, block, player);
    for (const from of block) {
      const u = state.cells[from].unit;
      if (!u || u.attacked) continue;
      for (const to of border) {
        if (!analyse(state, player, { type: 'move', from, to }).ok) continue;
        const score = targetScore(state, to, u, level, rng);
        if (!best || score > best.score) best = { score, action: { type: 'move', from, to } };
      }
    }
  }
  return best?.action ?? null;
}

const cautionOf = (state, level) => (state.wave <= 7 ? level.caution[0] : level.caution[1]);

/** Fusion quand l'entretien le permet et qu'une cible précieuse résiste à toute unité seule. */
function bestMerge(state, player, level) {
  const pct = multipliers(state).upkeep;
  for (const block of blocksOf(state, player)) {
    const st = blockStats(state, block);
    if (!st.hasCapital) continue;
    const cash = state.cells[block.find((i) => state.cells[i].building === 'capitale')].cash;
    const units = block.filter((i) => state.cells[i].unit && !state.cells[i].unit.attacked && !state.cells[i].building);
    if (units.length < 2) continue;
    const maxRank = Math.max(...units.map((i) => state.cells[i].unit.rank));
    const need = Math.min(
      ...borderOf(state, block, player).map((t) => Math.floor(defenseOf(state, t) / 100) + 1),
    );
    if (!Number.isFinite(need) || need > 4 || maxRank >= need) continue;
    let pick = null;
    for (const a of units) for (const b of units) {
      if (a >= b) continue;
      const ra = state.cells[a].unit.rank;
      const rb = state.cells[b].unit.rank;
      const sum = ra + rb;
      if (sum < need || sum > 4) continue;
      if (!analyse(state, player, { type: 'move', from: a, to: b }).ok) continue;
      const base = st.base - UNIT_UPKEEP[ra] - UNIT_UPKEEP[rb] + UNIT_UPKEEP[sum];
      const due = upkeepOf(base, pct);
      if (due * 100 > cautionOf(state, level) * st.income || due > cash + st.income) continue;
      if (!pick || sum < pick.sum) pick = { sum, a, b };
    }
    if (pick) return { type: 'move', from: pick.a, to: pick.b };
  }
  return null;
}

/**
 * Répartition : les petits blocs du départ ne passeraient jamais le seuil de prudence. Une première recrue y est
 * permise si elle peut prendre une case tout de suite et si cette case (+1 de revenu) suffit à payer l'entretien.
 */
const canBurst = (state, player, block, st, after, cash) =>
  modeOf(state) === 'repartition' &&
  !block.some((i) => state.cells[i].unit) &&
  after <= cash - RECRUIT_COST + st.income + 1 &&
  borderOf(state, block, player).some((t) => defenseOf(state, t) < 100);

function bestBuild(state, player, level, spent) {
  const pct = multipliers(state).upkeep;
  for (const block of blocksOf(state, player)) {
    const st = blockStats(state, block);
    if (!st.hasCapital) continue;
    const capIdx = block.find((i) => state.cells[i].building === 'capitale');
    const cash = state.cells[capIdx].cash;
    const empty = block.filter((i) => isEmpty(state.cells[i]));
    const due = upkeepOf(st.base, pct);
    // Ferme : l'entretien pèse trop sur le revenu.
    if (due * 100 > level.farmRatio * st.income) {
      const spots = empty.filter((i) => analyse(state, player, { type: 'farm', cell: i }).ok);
      spots.sort((a, b) => enemyNeighbors(state, a, player) - enemyNeighbors(state, b, player) || a - b);
      if (spots.length) return { type: 'farm', cell: spots[0] };
    }
    // Tour : surtout en phase 2, sur la case la plus exposée.
    if (state.wave >= 8 && state.wave <= 14) {
      const spots = empty.filter((i) => enemyNeighbors(state, i, player) > 0 && analyse(state, player, { type: 'tower', cell: i }).ok);
      spots.sort((a, b) => enemyNeighbors(state, b, player) - enemyNeighbors(state, a, player) || a - b);
      if (spots.length) return { type: 'tower', cell: spots[0] };
    }
    // Recrue : sous le seuil de prudence.
    if ((spent.get(capIdx) ?? 0) < level.maxRecruits && cash >= RECRUIT_COST) {
      const after = upkeepOf(st.base + UNIT_UPKEEP[1], pct);
      const prudent = after * 100 <= cautionOf(state, level) * st.income && after <= cash - RECRUIT_COST + st.income;
      if (prudent || canBurst(state, player, block, st, after, cash)) {
        const spots = empty.filter((i) => analyse(state, player, { type: 'recruit', cell: i }).ok);
        spots.sort((a, b) => enemyNeighbors(state, b, player) - enemyNeighbors(state, a, player) || a - b);
        if (spots.length) {
          spent.set(capIdx, (spent.get(capIdx) ?? 0) + 1);
          return { type: 'recruit', cell: spots[0] };
        }
      }
    }
  }
  return null;
}

/** Repositionne une unité vers le front (une seule fois par unité). */
function bestReposition(state, player, moved) {
  for (const block of blocksOf(state, player)) {
    if (block.length < 2) continue;
    for (const from of block) {
      const c = state.cells[from];
      if (!c.unit || c.unit.attacked || moved.has(from) || isFront(state, from, player)) continue;
      const spots = block.filter((i) => isEmpty(state.cells[i]) && isFront(state, i, player));
      spots.sort((a, b) => enemyNeighbors(state, b, player) - enemyNeighbors(state, a, player) || a - b);
      const to = spots.find((t) => analyse(state, player, { type: 'move', from, to: t }).ok);
      if (to !== undefined) {
        moved.add(to);
        return { type: 'move', from, to };
      }
      moved.add(from);
    }
  }
  return null;
}

/** Joue le tour complet du joueur courant (réveil déjà fait par le moteur), puis le termine. */
function playTurn(state0, { level = DEFAULT_LEVEL } = {}) {
  if (isCouncil(state0)) return playCouncilTurn(state0, level);
  const cfg = typeof level === 'string' ? LEVELS[level] : level;
  if (!cfg) throw new Error(`Niveau inconnu : ${level}`);
  const player = state0.current;
  const rng = createRng(state0.rng);
  let state = clone(state0);
  const events = [];
  const spent = new Map();
  const moved = new Set();
  const step = (action) => {
    const r = apply(state, player, action);
    if (!r.ok) throw new Error(`Action IA refusée : ${r.reason}`);
    state = r.state;
    events.push(...r.events);
  };
  for (let k = 0; k < MAX_STEPS && !state.over; k++) {
    const action =
      bestAttack(state, player, cfg, rng) ??
      bestMerge(state, player, cfg) ??
      bestBuild(state, player, cfg, spent) ??
      bestReposition(state, player, moved);
    if (!action) break;
    step(action);
  }
  state.rng = rng.state;
  if (state.over) return { state, events };
  const end = endTurn(state);
  return { state: end.state, events: [...events, ...end.events] };
}

/** Mode « IA contre IA » sans affichage : joue une partie entière et renvoie l'état final. */
function playGame(state, { level = DEFAULT_LEVEL, maxTurns = 1000 } = {}) {
  let s = state;
  for (let k = 0; k < maxTurns && !s.over; k++) s = playTurn(s, { level }).state;
  return s;
}

__exp.LEVELS = LEVELS;
__exp.playTurn = playTurn;
__exp.playGame = playGame;
});

__def("src/render/geometry.js", function (__exp, __req) {
// Géométrie des îles (design system, fiche Île, viewBox 60 × 80) : dessus hexagonal « pointe en haut »,
// flanc rocheux découpé dessous. Pas horizontal 60 ; pas vertical 60 × 0,866 ; lignes impaires décalées de 30.
const TILE_W = 60;
const TILE_H = 80;
const FACE_H = TILE_W / 0.866; // 69,28 : encombrement nominal du dessus
const ROW_STEP = TILE_W * 0.866; // 51,96
const FLANK = TILE_H - FACE_H; // 10,72
const PAD = 14;

const origin = (nc, i) => {
  const c = i % nc;
  const r = Math.floor(i / nc);
  return { x: c * TILE_W + (r % 2 ? TILE_W / 2 : 0), y: r * ROW_STEP };
};

const mapSize = (nc, nl) => ({
  width: nc * TILE_W + TILE_W / 2,
  height: (nl - 1) * ROW_STEP + TILE_H,
});

/** Dessus de l'île : `M30 2L58 18V51L30 67L2 51V18Z`. */
const FACE = 'M30 2L58 18V51L30 67L2 51V18Z';
/** Flanc rocheux sous le dessus. */
const FLANK_PATH = 'M2 50L30 67L58 50L57 58L46 64L41 72L31 79L21 70L13 66L3 58Z';
/** Pointillé de cible, en retrait du bord. */
const TARGET = 'M30 9L52 21.5V47.5L30 60L8 47.5V21.5Z';
/** Losange doré des liaisons, à gauche. */
const LINK = 'M12 40l5.5 5.5L12 51l-5.5-5.5z';

__exp.TILE_W = TILE_W;
__exp.TILE_H = TILE_H;
__exp.FACE_H = FACE_H;
__exp.ROW_STEP = ROW_STEP;
__exp.FLANK = FLANK;
__exp.PAD = PAD;
__exp.origin = origin;
__exp.mapSize = mapSize;
__exp.FACE = FACE;
__exp.FLANK_PATH = FLANK_PATH;
__exp.TARGET = TARGET;
__exp.LINK = LINK;
});

__def("src/render/glyphs.js", function (__exp, __req) {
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

const GLYPHS = {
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
const ORDERS = { 1: 'Vous', 2: 'Soufre', 3: 'Mercure', 4: 'Sel', 5: 'Plomb', 6: 'Vitriol' };

const defs = () =>
  Object.entries(GLYPHS)
    .map(([id, body]) => `<symbol id="g-${id}" viewBox="0 0 24 24">${body}</symbol>`)
    .join('');

const use = (id, x, y, size, cls = 'glyph') =>
  `<use class="${cls}" href="#g-${id}" x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${+size.toFixed(2)}" height="${+size.toFixed(2)}"/>`;

__exp.GLYPHS = GLYPHS;
__exp.ORDERS = ORDERS;
__exp.defs = defs;
__exp.use = use;
});

__def("src/render/watermark.js", function (__exp, __req) {
// Filigrane de géométrie sacrée (design system, fiche Carte) : deux cercles, deux triangles opposés et un carré,
// dessinés sur un repère de 800 × 800 centré et étiré pour couvrir la carte. Décoratif (aria-hidden).
// Le tracé est centré sur 0,0 pour que view.js puisse faire tourner `.rosace` ; le cadre de découpe, lui, ne tourne pas.
const p = (n) => +n.toFixed(2);

function watermark(x, y, width, height) {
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

__exp.watermark = watermark;
});

__def("src/render/map.js", function (__exp, __req) {
// Rendu SVG de la carte : fonction pure (état, vue) → chaîne de balisage. Aucun accès au DOM.
// Anatomie de l'île : design system, fiche Île (viewBox 60 × 80).
const { blocksOf, linkCells, defenseOf, phaseOf, UNIT_NAMES, isCouncil, resistanceOf, fmt } = __req("src/engine/index.js");
const { PAD, origin, mapSize, FACE, FLANK_PATH, TARGET, LINK } = __req("src/render/geometry.js");
const { defs, use, ORDERS } = __req("src/render/glyphs.js");
const { watermark } = __req("src/render/watermark.js");

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const phaseKey = (wave) => phaseOf(wave).key;

/** Nombre de points de défense : un point par cran de force à dépasser (force requise − 1). */
const defenseDots = (def) => Math.floor(def / 100 + 1e-9);

/** Libellé complet d'une case, lu par les lecteurs d'écran. */
function describeCell(state, i) {
  const c = state.cells[i];
  const col = (i % state.nc) + 1;
  const row = Math.floor(i / state.nc) + 1;
  const parts = [`Case colonne ${col}, ligne ${row}`];
  parts.push(c.owner ? `ordre ${c.owner} ${ORDERS[c.owner]}` : 'libre');
  if (c.building) parts.push(c.building + (c.building === 'capitale' ? `, caisse ${c.cash}` : ''));
  if (c.unit) parts.push(`${UNIT_NAMES[c.unit.rank]} rang ${c.unit.rank}, ${c.unit.attacked ? 'a déjà attaqué' : 'peut encore attaquer'}`);
  if (isCouncil(state)) parts.push(`résistance ${resistanceOf(state, i)}${c.wear ? ', entamée' : ''}`);
  else if (c.owner) parts.push(`défense ${fmt(defenseOf(state, i))}`);
  return parts.join(', ');
}

function linkSet(state, perspective) {
  const out = new Set();
  if (isCouncil(state)) return out; // pas de blocs, donc pas de liaisons
  for (const owner of state.players) {
    if (owner === perspective || state.eliminated[owner]) continue;
    for (const block of blocksOf(state, owner)) if (block.length >= 2) for (const i of linkCells(state, block)) out.add(i);
  }
  return out;
}

const at = ({ x, y }) => `translate(${+x.toFixed(2)} ${+y.toFixed(2)})`;
// Pièce ou bâtiment : 42 px sur une case de 60, centré au-dessus des points de défense.
const icon = (id, cls) => use(id, 9, 9, 42, cls);
const STAGGER = 45; // ms entre deux cases animées d'un même dessin

/** Une case. `over` reçoit les effets à dessiner au-dessus de toutes les îles (onde, vol, pièce perdue). */
function tile(state, i, view, links, prev, me, over) {
  const c = state.cells[i];
  if (c.hole) return '';
  const { x, y } = origin(state.nc, i);
  const fx = view.fx ?? {};
  const house = c.owner ? `house-${c.owner}` : 'house-free';
  const cls = ['island', c.owner ? `o${c.owner}` : 'ofree'];
  const before = prev?.cells[i];
  const taken = before && before.owner !== c.owner && c.owner;
  const landed = fx.move?.to === i && c.unit; // votre unité vient d'arriver ici
  const lost = before && before.owner === c.owner && ((before.building && !c.building) || (fx.lost?.has(i) && before.unit && !c.unit));
  let anim = '';
  if (taken) anim = 'anim-take';
  else if (before && before.unit && c.unit && c.unit.rank > before.unit.rank) anim = 'anim-merge';
  else if (lost) anim = 'anim-purge';
  else if (fx.cut?.has(i)) anim = 'anim-cut';
  else if (fx.hit?.has(i)) anim = 'anim-hit';
  else if (fx.refused === i) anim = 'anim-refus';
  else if (before && !landed && ((c.building && !before.building) || (c.unit && !before.unit))) anim = 'anim-build';
  else if (fx.open) anim = 'anim-open';
  if (anim) cls.push(anim);
  let delay = 0;
  if (anim === 'anim-open') delay = Math.round(Math.hypot(x - fx.open.x, y - fx.open.y) * 0.9);
  else if (landed && anim) delay = 240; // l'effet part quand l'unité se pose
  else if (anim) delay = Math.min(over.count++, 10) * STAGGER;
  const selected = view.selected === i;
  if (selected) cls.push('is-selected');
  const isOwnTarget = view.targets?.own.has(i);
  const isEnemyTarget = view.targets?.enemy.has(i);
  const mine = c.owner && c.owner === me;
  const ready = mine && c.unit && !c.unit.attacked;
  const hinted = view.hint === i; // case désignée par la consigne d'une leçon
  const label = describeCell(state, i) + (links.has(i) ? ', liaison' : '') + (selected ? ', sélectionnée' : '') +
    (isEnemyTarget ? ', cible à prendre' : isOwnTarget ? ', action possible' : '') + (hinted ? ', case de la consigne' : '');

  let g = `<g class="${cls.join(' ')}" data-cell="${i}" transform="${at({ x, y })}" role="button" aria-label="${esc(label)}" tabindex="${view.focus === i ? 0 : -1}"${delay ? ` style="--d:${delay}ms"` : ''}>`;
  if (anim) g += '<g class="corps">';
  g += `<path class="${house}-rock" d="${FLANK_PATH}"/>`;
  g += `<path class="face ${house}${selected ? ' selected-ring' : ''}" d="${FACE}"/>`;
  if (taken) g += `<path class="face ${before.owner ? `house-${before.owner}` : 'house-free'} ancien" d="${FACE}"/>`;
  if (isOwnTarget || isEnemyTarget) g += `<path class="${isEnemyTarget ? 'target-enemy' : 'target-own'}" d="${TARGET}" style="--d:${targetDelay(state, view, x, y)}ms"/>`;
  if (hinted) g += `<path class="lesson-hint-ground" d="${FACE}"/><path class="lesson-hint" d="${FACE}"/>`; // sous l'icône, pour ne pas couvrir le rang
  if (landed && anim !== 'anim-merge') g += '<g class="arrive">';
  if (c.unit) {
    const glyph = icon(`unit-${c.unit.rank}`, mine && c.unit.attacked ? 'glyph glyph-spent' : 'glyph');
    // À votre tour, une unité prête sautille ; `--p` décale les unités entre elles.
    g += ready && state.current === me && !state.over ? `<g class="pret" style="--p:${(i * 370) % 2400}ms">${glyph}</g>` : glyph;
    // Médaillons sombres : le bâtiment occupé en bas à gauche, le rang en bas à droite.
    if (c.building) g += `<circle class="badge" cx="13" cy="44" r="8.5"/>${use(c.building, 6.5, 37.5, 13, 'glyph glyph-small')}`;
    g += `<circle class="badge" cx="47" cy="44" r="8.5"/><text class="rank" x="47" y="49" text-anchor="middle">${c.unit.rank}</text>`;
  } else if (c.building) {
    g += icon(c.building);
  }
  if (landed && anim !== 'anim-merge') g += '</g>';
  if (c.owner || isCouncil(state)) {
    const nb = isCouncil(state) ? resistanceOf(state, i) : defenseDots(defenseOf(state, i));
    if (nb > 0) {
      const step = Math.min(9, 36 / (nb - 1)); // resserrés s'ils sont nombreux
      const x0 = 30 - ((nb - 1) * step) / 2;
      g += `<path class="defense-dots" d="${Array.from({ length: nb }, (_, k) => `M${+(x0 + k * step).toFixed(2)} 56h.01`).join('')}"/>`;
    }
  }
  if (links.has(i)) g += `<path class="link-diamond" d="${LINK}"${c.unit && c.building ? ' transform="translate(0 -17)"' : ''}/>`; // remonté si le médaillon du bâtiment occupe sa place
  if (ready) g += `<g class="unit-ready"><circle class="unit-ready-ground" cx="47" cy="16" r="7"/><circle class="unit-ready-dot" cx="47" cy="16" r="2.6"/></g>`;
  if (view.focus === i) g += `<path class="focus-ring" d="${FACE}"/>`;
  if (anim) g += '</g>';

  const effect = (body, d = delay) => over.push(`<g class="island ${cls[1]}" transform="${at({ x, y })}" style="--d:${d}ms">${body}</g>`);
  if (anim === 'anim-take' || anim === 'anim-merge' || anim === 'anim-cut') effect(`<path class="onde" d="${FACE}"/>`);
  if (lost) effect(`<g class="perdu">${icon(before.unit && !c.unit ? `unit-${before.unit.rank}` : before.building)}</g>`);
  if (landed) {
    const from = origin(state.nc, fx.move.from);
    effect(`<g class="vol" style="--dx:${+(from.x - x).toFixed(2)}px;--dy:${+(from.y - y).toFixed(2)}px"><circle class="${house} vol-fond" cx="30" cy="30" r="26"/>${icon(`unit-${fx.move.rank}`)}</g>`, 0);
  }
  return g + '</g>';
}

/** Les cibles s'allument, puis respirent, en s'éloignant de l'unité choisie. */
function targetDelay(state, view, x, y) {
  if (view.selected == null) return 0;
  const from = origin(state.nc, view.selected);
  return Math.min(320, Math.round(Math.hypot(x - from.x, y - from.y) * 0.8));
}

/**
 * @param state  état du moteur
 * @param view   { selected?: indice, focus?: indice (tabindex 0), hint?: case de la consigne d'une leçon, targets?: {own:Set, enemy:Set}, perspective?: ordre du joueur (1 par défaut), fx?: effets }
 *               fx = { move?: {from, to, rank}, lost?, cut?, hit?: Set, refused?: indice, open?: bool, turn?: bool, reveal?: bool } (voir src/ui/motion.js)
 * @param prev   état précédent (facultatif) pour marquer les cases animées (prise, fusion, construction, purge)
 * Le balisage est toujours celui de l'état final : les classes ne s'animent que sous [data-motion='normal'].
 */
function renderMap(state, view = {}, prev = null) {
  const { width, height } = mapSize(state.nc, state.nl);
  const me = view.perspective ?? 1;
  const links = linkSet(state, me);
  const over = Object.assign([], { count: 0 });
  const fx = { ...view.fx, open: view.fx?.open && { x: width / 2, y: height / 2 } };
  const tiles = state.cells.map((_, i) => tile(state, i, { ...view, fx }, links, prev, me, over)).join('');
  const W = width + 2 * PAD;
  const H = height + 2 * PAD;
  const old = prev && phaseKey(prev.wave) !== phaseKey(state.wave) ? phaseKey(prev.wave) : null;
  const vb = `${-PAD} ${-PAD} ${W} ${H}`;
  return (
    `<svg class="map" xmlns="http://www.w3.org/2000/svg" data-phase="${phaseKey(state.wave)}" viewBox="${vb}" role="group" aria-label="Carte de ${state.nc} sur ${state.nl} cases">` +
    `<defs>${defs()}<clipPath id="map-clip"><rect x="${-PAD}" y="${-PAD}" width="${W}" height="${H}" rx="14"/></clipPath></defs>` +
    `<rect class="map-bg" x="${-PAD}" y="${-PAD}" width="${W}" height="${H}" rx="14"/>` +
    (old ? `<rect class="map-bg phase-sortante" data-phase="${old}" x="${-PAD}" y="${-PAD}" width="${W}" height="${H}" rx="14"/>` : '') +
    watermark(-PAD, -PAD, W, H) +
    `<rect class="map-edge" x="${-PAD + 2}" y="${-PAD + 2}" width="${W - 4}" height="${H - 4}" rx="12"/>` +
    `<g class="tiles${fx.turn ? ' a-vous' : ''}${fx.reveal ? ' revele' : ''}">${tiles}</g>` +
    `<g class="effets" aria-hidden="true">${over.join('')}</g></svg>`
  );
}

__exp.esc = esc;
__exp.phaseKey = phaseKey;
__exp.defenseDots = defenseDots;
__exp.describeCell = describeCell;
__exp.renderMap = renderMap;
});

__def("src/render/view.js", function (__exp, __req) {
// Vue DOM de la carte : met à jour le SVG, zoom (molette, pincement) et défilement (glisser) au-delà de l'échelle 1.
const { renderMap } = __req("src/render/map.js");
const { TILE_W } = __req("src/render/geometry.js");

const MIN_TILE_PX = 48; // cible tactile minimale : une île ne s'affiche jamais plus étroite

const SPIN_MS = 120000; // un tour de rosace pendant votre tour ; dix fois plus vite pendant ceux des autres
const SPIN_FAST = 10;

function createMapView(container) {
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

__exp.MIN_TILE_PX = MIN_TILE_PX;
__exp.createMapView = createMapView;
});

__def("src/render/targets.js", function (__exp, __req) {
const { analyse, blockFrom, neighbors } = __req("src/engine/index.js");

/** Règles « Conseil » : cases où l'ordre armé est possible (assaut sur les voisines, bâtiment sur les siennes). */
function councilTargets(state, player, type) {
  const cells = new Set(state.cells.flatMap((_, cell) => (analyse(state, player, { type, cell }).ok ? [cell] : [])));
  return type === 'assault' ? { own: new Set(), enemy: cells } : { own: cells, enemy: new Set() };
}

/** Cibles possibles de l'unité choisie : cases du bloc (déplacement, fusion) et cases à prendre. */
function computeTargets(state, player, from) {
  const own = new Set();
  const enemy = new Set();
  const c = state.cells[from];
  if (!c || !c.unit || c.owner !== player) return { own, enemy };
  const block = blockFrom(state, from);
  const candidates = new Set(block);
  for (const i of block) for (const n of neighbors(state, i)) candidates.add(n);
  for (const to of candidates) {
    const r = analyse(state, player, { type: 'move', from, to });
    if (!r.ok) continue;
    (r.kind === 'attack' ? enemy : own).add(to);
  }
  return { own, enemy };
}

__exp.councilTargets = councilTargets;
__exp.computeTargets = computeTargets;
});

__def("src/ui/format.js", function (__exp, __req) {
// Les cinq formats d'écran du design system et leurs réglages d'interface.
/** portrait 390 × 844, paysage 844 × 390, pliable 884 × 800, tablette 1180 × 820, ordinateur 1440 × 900. */
function formatOf(width, height) {
  if (height <= 500 && width > height) return 'paysage';
  if (width < 600) return 'portrait';
  if (width <= 1000) return 'pliable';
  if (width <= 1300) return 'tablette';
  return 'ordinateur';
}

const LOG_LINES = { portrait: 1, paysage: 1, pliable: 4, tablette: 2, ordinateur: 7 };
const isCompact = (f) => f === 'portrait' || f === 'paysage';
const hasLegend = (f) => !isCompact(f);
const housesInRow = (f) => f === 'portrait' || f === 'paysage' || f === 'pliable';

__exp.formatOf = formatOf;
__exp.LOG_LINES = LOG_LINES;
__exp.isCompact = isCompact;
__exp.hasLegend = hasLegend;
__exp.housesInRow = housesInRow;
});

__def("src/ui/settings.js", function (__exp, __req) {
// Réglages du joueur, conservés dans le navigateur (localStorage) quand il est disponible.
const { LEVELS } = __req("src/ai/levels.js");
const { MODES, RULES, MIN_PLAYERS, MAX_PLAYERS } = __req("src/engine/index.js");

const DEFAULTS = { level: 'normal', seed: '', size: 'auto', reducedMotion: false, tutorial: true, volume: 50, music: false, rules: 'blocs', mode: 'classique', players: 4, lessonSeen: false };
const SIZES = { petite: [9, 8], moyenne: [11, 10], grande: [13, 12] };
/** Carte « automatique » : assez petite pour des îles de 48 px au moins (design system : 7 × 9 sur téléphone, 12 × 13 sur ordinateur). */
const AUTO_SIZES = { portrait: [7, 9], paysage: [9, 7], pliable: [9, 10], tablette: [11, 12], ordinateur: [12, 13] };

const sizeFor = (settings, format) => (settings.size === 'auto' ? AUTO_SIZES[format] : SIZES[settings.size]) ?? SIZES.moyenne;
const KEY = 'hexrect.settings';

function loadSettings(storage = globalThis.localStorage) {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(storage?.getItem(KEY) ?? '{}') };
    if (!Object.hasOwn(LEVELS, s.level)) s.level = DEFAULTS.level;
    if (!RULES.includes(s.rules)) s.rules = DEFAULTS.rules;
    if (!MODES.includes(s.mode)) s.mode = DEFAULTS.mode;
    if (!Number.isInteger(s.players) || s.players < MIN_PLAYERS || s.players > MAX_PLAYERS) s.players = DEFAULTS.players;
    s.lessonSeen = s.lessonSeen === true; // leçons déjà ouvertes : l'écran titre ne les met plus en avant
    return s;
  } catch {
    return { ...DEFAULTS };
  }
}

function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* stockage indisponible : les réglages valent pour la session */
  }
}

/** Graine saisie (entier ≥ 1) ou graine tirée au hasard. */
function seedFrom(settings, random = Math.random) {
  const n = Math.floor(Number(settings.seed));
  return Number.isFinite(n) && n > 0 ? n : 1 + Math.floor(random() * 2147483646);
}

__exp.DEFAULTS = DEFAULTS;
__exp.SIZES = SIZES;
__exp.AUTO_SIZES = AUTO_SIZES;
__exp.sizeFor = sizeFor;
__exp.loadSettings = loadSettings;
__exp.saveSettings = saveSettings;
__exp.seedFrom = seedFrom;
});

__def("src/ui/components.js", function (__exp, __req) {
// Composants du HUD d'après le design system : fonctions pures (données → chaîne HTML), sans accès au DOM.
const {
  blocksOf, blockFrom, blockStats, upkeepOf, multipliers, farmCost, towerCost, phaseOf,
  RECRUIT_COST, CASH_CAP, LAST_WAVE, CASCADE_TURNS, ranking, modeOf,
  isCouncil, councilCosts, incomeOf,
} = __req("src/engine/index.js");
const { GLYPHS, ORDERS } = __req("src/render/glyphs.js");
const { esc, phaseKey } = __req("src/render/map.js");
const { LOG_LINES, isCompact, hasLegend, housesInRow } = __req("src/ui/format.js");

const signed = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}`;
const icon = (id, cls = 'icon') =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${GLYPHS[id]}</svg>`;

/** Écart à la normale : « entretien +20 % », « défense normale ». */
const effect = (name, pct, normal) => `${name} ${pct === 100 ? normal : `${signed(pct - 100)} %`}`;
const phasePhrase = (phase) => `${effect('Entretien', phase.upkeep, 'normal')}, ${effect('défense', phase.defense, 'normale')}.`;

/** Bloc actif pour la jauge : celui de la case choisie, sinon le plus grand bloc du joueur. */
function activeBlock(state, player, hint) {
  let block = null;
  if (hint != null && state.cells[hint]?.owner === player) block = blockFrom(state, hint);
  if (!block || block.length < 2) {
    block = blocksOf(state, player).filter((b) => b.length >= 2).sort((a, b) => b.length - a.length)[0] ?? null;
  }
  if (!block) return null;
  const st = blockStats(state, block);
  const capIdx = block.find((i) => state.cells[i].building === 'capitale');
  const due = upkeepOf(st.base, multipliers(state).upkeep);
  return { block, size: st.size, cash: capIdx === undefined ? 0 : state.cells[capIdx].cash, income: st.income, due, net: st.income - due };
}

function bandeau(state) {
  const phase = phaseOf(state.wave);
  const cells = Array.from({ length: LAST_WAVE }, (_, k) => {
    const w = k + 1;
    return `<li class="f f-${phaseKey(w)}${w === state.wave ? ' is-current' : ''}${w > state.wave ? ' is-future' : ''}"></li>`;
  }).join('');
  const cascade = state.cascade > 0 ? ` · cascade ${state.cascade}/${CASCADE_TURNS}` : '';
  return (
    `<div class="titre"><h1 class="title-xl">HexRect</h1></div>` +
    `<div class="vague"><span class="wave">Vague ${state.wave}/${LAST_WAVE}${cascade}</span>` +
    `${isCouncil(state) ? '' : `<span class="badge" data-phase="${phase.key}">${phase.name}</span>`}</div>` +
    `<ol class="frieze" aria-hidden="true">${cells}</ol>` +
    `<p class="phrase">${esc(isCouncil(state) ? 'Une seule bourse pour attaquer et bâtir.' : phasePhrase(phase))}</p>`
  );
}

/** Règles « Conseil » : la bourse remplace la jauge d'entretien. */
function bourse(state, player = 1) {
  const purse = state.purse[player];
  const income = incomeOf(state, player);
  return (
    `<div class="jauge jauge-ok" role="img" aria-label="Bourse : ${purse} pièces. Revenu : ${income} par vague.">` +
    `<div class="jauge-texte"><span class="caisse">Bourse ${purse}</span><span class="solde">+${income}/vague</span></div></div>`
  );
}

function jauge(state, active) {
  if (isCouncil(state)) return bourse(state);
  if (!active) return `<div class="jauge jauge-vide" role="img" aria-label="Aucun bloc avec capitale"><span>Aucun bloc avec capitale</span></div>`;
  const ratio = active.income ? active.due / active.income : active.due ? 2 : 0;
  const pct = Math.round(ratio * 100);
  const level = ratio < 0.8 ? 'ok' : ratio <= 1 ? 'warn' : 'danger';
  const width = Math.min(100, Math.round((ratio / 1.2) * 100));
  const label = `Caisse du bloc : ${active.cash} sur ${CASH_CAP} pièces. Revenu ${active.income}, entretien ${active.due} (${pct} % du revenu). Solde ${signed(active.net)} par tour.`;
  return (
    `<div class="jauge jauge-${level}" role="img" aria-label="${esc(label)}">` +
    `<div class="jauge-texte"><span class="caisse">Caisse ${active.cash}/${CASH_CAP}</span><span class="solde">${signed(active.net)}/tour${active.net < 0 ? ' · déficit' : ''}</span></div>` +
    `<div class="rail"><div class="rempli" style="width:${width}%"></div></div></div>`
  );
}

/** `playing` : ordre adverse en train de jouer, mis en avant. */
function maisons(state, format, playing = null) {
  const counts = Array(state.players.length + 1).fill(0);
  for (const c of state.cells) if (!c.hole && c.owner) counts[c.owner]++;
  const items = state.players.map((p) => {
    const out = state.eliminated[p];
    return (
      `<li class="maison${out ? ' is-out' : ''}${p === playing ? ' is-playing' : ''}">` +
      `<span class="pastille o${p}">${icon(`seal-${p}`)}</span>` +
      `<span class="nom">${ORDERS[p]}</span><span class="cases">${counts[p]}</span>` +
      `<span class="sr">${out ? ', éliminé' : ''} ${counts[p]} cases</span></li>`
    );
  }).join('');
  return `<ul class="maisons ${housesInRow(format) ? 'en-ligne' : 'en-colonne'}" aria-label="Les ordres et leurs cases">${items}</ul>`;
}

const ORDER_DEFS = [
  { id: 'recruit', glyph: 'recrue', name: 'Recrue', verb: 'Recruter', desc: 'Un Apprenti, ou +1 rang sur une unité.' },
  { id: 'farm', glyph: 'ferme', name: 'Ferme', verb: 'Bâtir une ferme', desc: '+4 pièces, sans entretien.' },
  { id: 'tower', glyph: 'tour', name: 'Tour', verb: 'Bâtir une tour', desc: 'Défense 2 autour, entretien 1.' },
];

const COUNCIL_DEFS = [
  { id: 'assault', glyph: 'assaut', name: 'Assaut', verb: 'Lancer un assaut', desc: '−1 résistance ; +1 pièce tous les 4 assauts.' },
  { id: 'village', glyph: 'village', name: 'Village', verb: 'Bâtir un village', desc: '+2 pièces par vague.' },
  { id: 'fort', glyph: 'fort', name: 'Fort', verb: 'Bâtir un fort', desc: '+2 de résistance sur la case.' },
];
const orderDefs = (state) => (isCouncil(state) ? COUNCIL_DEFS : ORDER_DEFS);

function orderCosts(state, player, active) {
  if (isCouncil(state)) return councilCosts(state);
  return {
    recruit: RECRUIT_COST,
    farm: farmCost(state, player),
    tower: active ? towerCost(state, active.block) : 15,
  };
}

function ordres(state, active, armed, format, player = 1) {
  const costs = orderCosts(state, player, active);
  const cash = isCouncil(state) ? state.purse[player] : active?.cash ?? 0;
  const compact = isCompact(format);
  return orderDefs(state).map((o, k) => {
    const cost = costs[o.id];
    const ok = cash >= cost;
    const label = `${o.verb}, ${cost} pièce${cost > 1 ? 's' : ''}. ${o.desc}${ok ? '' : ' Trop cher.'}`;
    return (
      `<button type="button" class="ordre${ok ? '' : ' trop-cher'}" data-action="arm" data-order="${o.id}" aria-pressed="${armed === o.id}" aria-keyshortcuts="${k + 1}" aria-label="${esc(label)}" title="${esc(o.desc)}">` +
      `${icon(o.glyph, 'icon icon-lg')}<span class="ordre-texte"><span class="ordre-nom">${o.name}</span>` +
      `${compact ? '' : `<span class="ordre-desc">${esc(o.desc)}</span>`}</span>` +
      `<span class="prix">${cost}${ok ? '' : '<small>trop cher</small>'}</span></button>`
    );
  }).join('');
}

/** Pendant les tours adverses, le bouton dit qui joue et permet de passer la suite. */
const boutonFinir = (state, playing = null) =>
  playing && state.current !== 1 && !state.over
    ? `<button type="button" class="finir attente" data-action="finish" aria-keyshortcuts="F">${ORDERS[playing]} joue… Passer</button>`
    : `<button type="button" class="finir" data-action="finish" aria-keyshortcuts="F"${state.over ? ' disabled' : ''}>${state.wave === LAST_WAVE ? `Clore la vague ${LAST_WAVE}` : 'Finir la vague'}</button>`;

const boutonAnnuler = (canUndo) =>
  `<button type="button" class="secondaire annuler" data-action="undo" aria-keyshortcuts="Z"${canUndo ? '' : ' disabled'}>Annuler la dernière action</button>`;

/** `motion` : true ou false selon le réglage ; null si le système demande déjà moins de mouvement (rien à régler ici). `canExport` : partie en cours. */
const outils = (motion = null, canExport = true) =>
  `<div class="outils"><button type="button" class="secondaire" data-action="export"${canExport ? '' : ' disabled'}>Exporter la partie</button>` +
  `<button type="button" class="secondaire" data-action="screen" data-screen="title">Menu</button>` +
  `${motion === null ? '' : `<button type="button" class="secondaire" data-action="motion">Animations : ${motion ? 'oui' : 'non'}</button>`}</div>`;

/** Outils pendant une leçon : recommencer ou revenir au menu (pas d'export ni de sauvegarde). */
const outilsLecon = (id) =>
  `<div class="outils"><button type="button" class="secondaire" data-action="lesson" data-lesson="${id}">Recommencer la leçon</button>` +
  `<button type="button" class="secondaire" data-action="screen" data-screen="title">Quitter</button></div>`;

/** Fin d'une leçon : ce qu'il faut retenir, puis la leçon suivante (ou une partie), recommencer, ou le menu. `opening` : comme `panneauFin`. */
function panneauLecon(lesson, next = null, opening = false) {
  const title = `Leçon ${lesson.id} réussie`;
  const go = next
    ? `<button type="button" class="finir inverse" data-action="lesson" data-lesson="${next.id}">Leçon ${next.id} : ${esc(next.title)}</button>`
    : `<button type="button" class="finir inverse" data-action="screen" data-screen="partie">Jouer une partie</button>`;
  return (
    `<div class="voile${opening ? ' entre' : ''}"><div class="panneau" role="dialog" aria-modal="true" aria-label="${esc(title)}">` +
    `<h2 class="title-panel">${esc(title)}</h2><p>${esc(lesson.title)}. ${esc(lesson.retenir)}</p>` + go +
    `<button type="button" class="secondaire" data-action="lesson" data-lesson="${lesson.id}">Recommencer</button>` +
    `<button type="button" class="secondaire" data-action="screen" data-screen="title">Menu</button></div></div>`
  );
}

/** Carton de changement de phase, posé un instant sur la carte. Décoratif : le bandeau et le journal disent la même chose. Rien en règles « Conseil », où les phases n'ont pas d'effet. */
const cartonPhase = (state) => {
  if (isCouncil(state)) return '';
  const phase = phaseOf(state.wave);
  return `<div class="carton" aria-hidden="true"><span class="carton-nom">${phase.name}</span><span class="carton-phrase">${esc(phasePhrase(phase))}</span></div>`;
};

function journal(lines, format) {
  const n = LOG_LINES[format];
  const items = lines.slice(0, n).map((l, k) => `<li class="${k === 0 ? 'recent' : 'ancien'}">${esc(l.text)}</li>`).join('');
  return `<ol class="journal-liste" aria-live="polite" aria-label="Journal">${items}</ol>`;
}

function legende(format, state) {
  if (!hasLegend(format)) return '';
  if (state && isCouncil(state)) {
    return (
      `<ul class="legende" aria-label="Légende">` +
      `<li><span class="lg lg-own"></span>Case où bâtir</li>` +
      `<li><span class="lg lg-enemy"></span>Case à attaquer</li>` +
      `<li><span class="lg-points" aria-hidden="true">••</span>Résistance : un point par assaut à payer</li></ul>`
    );
  }
  return (
    `<ul class="legende" aria-label="Légende">` +
    `<li><span class="lg lg-own"></span>Case possible : déplacement ou fusion</li>` +
    `<li><span class="lg lg-enemy"></span>Case à prendre ; le nombre est la défense à dépasser</li>` +
    `<li><span class="lg lg-link"></span>Liaison ennemie : la prendre coupe le bloc</li></ul>`
  );
}

function conseil(state, ui) {
  // En compact les boutons n'ont pas de description : elle s'affiche quand l'ordre est armé.
  const resting = isCouncil(state) && ui.armed === 'assault'; // toujours armé : pas besoin de l'expliquer sans cesse
  const armed = ui.compact && !resting && !state.over && orderDefs(state).find((o) => o.id === ui.armed);
  if (armed) return `${armed.name} : ${armed.desc} Touchez une case.`;
  if (!ui.tutorial || state.wave > 3 || state.over) return '';
  if (isCouncil(state)) {
    if (ui.armed === 'village') return 'Touchez une de vos cases vides. Un village reste debout si la case est prise : gardez-le loin du front.';
    if (ui.armed === 'fort') return 'Touchez une de vos cases vides, de préférence face à un adversaire.';
    if (state.wave === 1) return 'Touchez une case en pointillé pour l’attaquer. Les points sous une case sont les assauts qu’il faut pour la prendre.';
    if (state.wave === 2) return 'Chaque série de 4 assauts dans le même tour renchérit le suivant. Bâtissez avec le reste.';
    return 'Un assaut entame la case pour de bon : vous pourrez la finir à la vague suivante.';
  }
  if (ui.armed) return "Touchez une case vide de votre bloc pour bâtir. Touchez de nouveau l'ordre pour le retirer.";
  if (ui.selected != null) return 'Violet, trait plein : déplacement ou fusion. Rouge, pointillé : case à prendre ; le nombre est la défense à dépasser.';
  if (state.wave === 1 && modeOf(state) === 'repartition') return 'Chaque groupe de cases a sa propre caisse. Armez Recrue, touchez une de vos cases, puis prenez une case voisine pour relier vos groupes.';
  if (state.wave === 1) return "Touchez une de vos unités (le chiffre est son rang), puis une case voisine de votre bloc. Finissez la vague quand vous avez joué.";
  if (state.wave === 2) return 'La caisse paie l\'entretien à chaque vague. Quand la jauge passe à l\'orange, bâtissez une ferme.';
  return 'Les losanges dorés sont des liaisons ennemies : les prendre coupe un bloc en deux.';
}

const END_REASONS = {
  'cascade terminée': 'La cascade s’achève : les ordres en faillite passent derrière, puis le plus de cases l’emporte.',
  'dernière vague terminée': 'La vague 22 s’achève : le plus de cases l’emporte.',
  'dernier ordre en vie': 'Il ne reste qu’un ordre en vie.',
  'chute': 'Votre capitale est tombée.',
};

/** `opening` : vrai au premier affichage, pour ne jouer l'entrée qu'une fois. */
function panneauFin(state, reason, winner, opening = false) {
  const rows = ranking(state);
  const you = winner === 1;
  const title = you ? 'Victoire' : `L’ordre du ${ORDERS[winner]} l’emporte`;
  const list = rows.map((r, k) => (
    `<li class="${r.owner === 1 ? 'vous' : ''}"><span class="place">${k + 1}</span><span class="pastille o${r.owner}">${icon(`seal-${r.owner}`)}</span>` +
    `<span class="nom">${ORDERS[r.owner]}</span><span class="sort">${!r.alive ? 'tombe' : r.solvent === false ? 'en faillite' : 'survit'}</span><span class="cases">${r.cells}</span></li>`
  )).join('');
  return (
    `<div class="voile${opening ? ' entre' : ''}"><div class="panneau" role="dialog" aria-modal="true" aria-label="${esc(title)}">` +
    `<h2 class="title-panel">${esc(title)}</h2><p>${esc(reason === 'chute' && isCouncil(state) ? 'Vous n’avez plus aucune case.' : END_REASONS[reason] ?? reason)}</p>` +
    `<ol class="classement">${list}</ol>` +
    `<button type="button" class="finir inverse" data-action="screen" data-screen="partie">Nouvelle partie</button></div></div>`
  );
}

__exp.icon = icon;
__exp.phasePhrase = phasePhrase;
__exp.activeBlock = activeBlock;
__exp.bandeau = bandeau;
__exp.jauge = jauge;
__exp.maisons = maisons;
__exp.orderDefs = orderDefs;
__exp.orderCosts = orderCosts;
__exp.ordres = ordres;
__exp.boutonFinir = boutonFinir;
__exp.boutonAnnuler = boutonAnnuler;
__exp.outils = outils;
__exp.outilsLecon = outilsLecon;
__exp.panneauLecon = panneauLecon;
__exp.cartonPhase = cartonPhase;
__exp.journal = journal;
__exp.legende = legende;
__exp.conseil = conseil;
__exp.panneauFin = panneauFin;
});

__def("src/tutorial/lessons.js", function (__exp, __req) {
// Leçons courtes sur de petites cartes fixes. Données et suivi pur (aucun DOM) ; le contrôleur
// (src/ui/game.js) envoie des signaux et affiche la consigne de l'étape en cours.
// Consignes courtes : elles doivent tenir sur un téléphone tenu en largeur (320 px de haut).
// Contexte des cases marquées (`hint`) : { state, selected, armed }.
// Signal : { type: 'select', cell } | { type: 'action', action, ok, events, state (avant l'action) } | { type: 'finish' }.
const { emptyState } = __req("src/engine/index.js");

/** Cases de vos unités, dans l'ordre de la carte ; `unitCell` : la première. */
const unitCells = (state) => state.cells.flatMap((c, i) => (c.owner === 1 && c.unit ? [i] : []));
const unitCell = (state) => unitCells(state)[0] ?? null;
const happened = (s, type) => s.type === 'action' && s.ok && s.events.some((e) => e.type === type);
const took = (s, victim) => s.type === 'action' && s.ok && s.events.some((e) => e.type === 'prise' && (victim === undefined || e.victim === victim));

/**
 * Leçon 1, carte 6 × 5 (indice = ligne × 6 + colonne).
 * Vous : capitale 13, cases 7 et 14, un Apprenti en 7. Ennemi : 15, tour 16, capitale 22 (défense 2 × 0,9 = 1,8).
 * Case libre à prendre : 8 (elle touche votre bloc, défense 0).
 */
function lesson1Start() {
  const s = emptyState(6, 5, 1, 2);
  s.mode = 'classique';
  for (const i of [0, 5, 11, 24, 29]) s.cells[i].hole = true;
  for (const i of [7, 13, 14]) s.cells[i].owner = 1;
  for (const i of [15, 16, 22]) s.cells[i].owner = 2;
  Object.assign(s.cells[13], { building: 'capitale', cash: 10 });
  Object.assign(s.cells[22], { building: 'capitale', cash: 0 });
  s.cells[16].building = 'tour';
  s.cells[7].unit = { rank: 1, attacked: false };
  return s;
}

/**
 * Leçon 2, même île que la leçon 1. Vous : capitale 13, cases 7, 8 et 14, un Apprenti en 7, caisse 20.
 * Ennemi : 15, tour 16, capitale 22. Recrue en 14, fusion des deux Apprentis, puis prise de 15 (2 > 1,8).
 */
function lesson2Start() {
  const s = lesson1Start();
  s.cells[8].owner = 1;
  s.cells[13].cash = 20;
  return s;
}

/** L'autre unité que celle choisie (fusion). */
const otherUnit = ({ state, selected }) => unitCells(state).find((i) => i !== selected) ?? null;

const LESSONS = [
  {
    id: 1,
    title: 'Bouger et prendre',
    start: lesson1Start,
    retenir: 'Une unité se déplace librement dans son bloc et attaque une fois par vague. La prise exige une force strictement supérieure à la défense.',
    steps: [
      {
        id: 'choisir',
        text: 'Touchez votre Apprenti (case marquée). Sa pastille dorée : il peut encore attaquer.',
        hint: ({ state }) => unitCell(state),
        done: (s) => s.type === 'select',
      },
      {
        id: 'deplacer',
        text: 'Touchez la case marquée : il s’y déplace librement, dans son bloc.',
        hint: ({ selected, state }) => (selected == null ? unitCell(state) : 14),
        done: (s) => happened(s, 'deplacement'),
      },
      {
        id: 'refus',
        text: 'Choisissez-le, puis tentez la case ennemie marquée.',
        hint: ({ selected, state }) => (selected == null ? unitCell(state) : 15),
        done: (s) => s.type === 'action' && !s.ok && s.action?.type === 'move' && s.state.cells[s.action.to]?.owner > 1,
      },
      {
        id: 'prendre',
        text: 'Refusé : la tour défend à 1,8, plus que sa force 1. Prenez la case libre marquée.',
        hint: ({ selected, state }) => (selected == null ? unitCell(state) : 8),
        done: (s) => took(s, 0),
      },
      {
        id: 'finir',
        text: 'Case prise, pastille éteinte : il a attaqué. Touchez « Finir la vague ».',
        hint: () => null,
        done: (s) => s.type === 'finish',
      },
    ],
  },
  {
    id: 2,
    title: 'Recruter et fusionner',
    start: lesson2Start,
    retenir: 'Une recrue coûte 10 pièces. Deux unités fusionnent en additionnant leurs rangs (4 au plus) ; recruter sur une unité monte aussi son rang. Mais l’entretien grimpe vite : 2, 6, 14, puis 30 par vague.',
    steps: [
      {
        id: 'recruter',
        text: 'Touchez « Recrue », puis la case marquée (10 pièces).',
        hint: ({ armed }) => (armed === 'recruit' ? 14 : null),
        done: (s) => happened(s, 'recrue'),
      },
      {
        id: 'fusionner',
        text: 'Touchez un Apprenti, puis l’autre : ils fusionnent en Adepte, rang 2.',
        hint: (ctx) => (ctx.selected == null ? unitCell(ctx.state) : otherUnit(ctx)),
        // Recruter sur l'Apprenti (renfort) mène au même Adepte.
        done: (s) => happened(s, 'fusion') || (happened(s, 'recrue') && s.state.cells[s.action.cell]?.unit),
      },
      {
        id: 'prendre',
        text: 'Avec l’Adepte (force 2), prenez la case marquée : défense 1,8.',
        hint: ({ selected, state }) => (selected == null ? unitCell(state) : 15),
        done: (s) => took(s, 2),
      },
      {
        id: 'finir',
        text: 'Un Adepte coûte 6 par vague, 3 fois un Apprenti. Touchez « Finir la vague ».',
        hint: () => null,
        done: (s) => s.type === 'finish',
      },
    ],
  },
];

const lessonById = (id) => LESSONS.find((l) => l.id === id) ?? null;
/** Leçon suivante, ou null après la dernière. */
const nextLesson = (id) => LESSONS[LESSONS.findIndex((l) => l.id === id) + 1] ?? null;

/** Suivi d'une leçon : étapes réussies, dans n'importe quel ordre. */
const startLesson = (id) => ({ id, done: [] });

/** Étape en cours (la première non réussie), ou null si la leçon est finie. */
function currentStep(progress) {
  const lesson = lessonById(progress.id);
  const k = lesson.steps.findIndex((st) => !progress.done.includes(st.id));
  return k < 0 ? null : { ...lesson.steps[k], index: k, count: lesson.steps.length };
}

const isComplete = (progress) => currentStep(progress) === null;

/**
 * Enregistre un signal : toute étape non réussie qu'il valide est cochée (une recrue posée sur l'Apprenti
 * vaut recrue et fusion). « Finir la vague » ne clôt la leçon que si c'est l'étape en cours.
 * Renvoie un nouveau suivi et `changed`.
 */
function advance(progress, signal) {
  const lesson = lessonById(progress.id);
  const step = currentStep(progress);
  if (!step) return { progress, changed: false };
  const open = lesson.steps.filter((st) => !progress.done.includes(st.id));
  const hits = signal.type === 'finish'
    ? (step.id === 'finir' ? [step] : [])
    : open.filter((st) => st.id !== 'finir' && st.done(signal));
  if (!hits.length) return { progress, changed: false };
  return { progress: { ...progress, done: [...progress.done, ...hits.map((st) => st.id)] }, changed: true };
}

/** Consigne affichée : « Étape 2 sur 5. … ». */
function instruction(progress) {
  const step = currentStep(progress);
  return step ? `Étape ${step.index + 1} sur ${step.count}. ${step.text}` : '';
}

/** Case à mettre en évidence sur la carte, ou null. */
function hintCell(progress, ctx) {
  const step = currentStep(progress);
  const cell = step?.hint(ctx);
  return cell == null || cell < 0 ? null : cell;
}

__exp.LESSONS = LESSONS;
__exp.lessonById = lessonById;
__exp.nextLesson = nextLesson;
__exp.startLesson = startLesson;
__exp.currentStep = currentStep;
__exp.isComplete = isComplete;
__exp.advance = advance;
__exp.instruction = instruction;
__exp.hintCell = hintCell;
});

__def("src/ui/keyboard.js", function (__exp, __req) {
// Navigation clavier sur la grille hexagonale (lignes décalées) et raccourcis.
const { TILE_W } = __req("src/render/geometry.js");

const xOf = (nc, c, r) => c * TILE_W + (r % 2 ? TILE_W / 2 : 0);

/**
 * Case voisine dans la direction d'une flèche. Gauche et droite sautent les trous de la ligne ;
 * haut et bas visent la case la plus proche à l'horizontale dans la ligne voisine (la suivante s'il n'y en a pas).
 * Renvoie `from` quand il n'y a nulle part où aller.
 */
function moveFocus(state, from, key) {
  const { nc, nl, cells } = state;
  const r = Math.floor(from / nc);
  const c = from % nc;
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const step = key === 'ArrowLeft' ? -1 : 1;
    for (let cc = c + step; cc >= 0 && cc < nc; cc += step) if (!cells[r * nc + cc].hole) return r * nc + cc;
    return from;
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const d = key === 'ArrowUp' ? -1 : 1;
    const x0 = xOf(nc, c, r);
    for (let rr = r + d; rr >= 0 && rr < nl; rr += d) {
      let best = -1;
      let bestDx = Infinity;
      for (let cc = 0; cc < nc; cc++) {
        if (cells[rr * nc + cc].hole) continue;
        const dx = Math.abs(xOf(nc, cc, rr) - x0);
        if (dx < bestDx) {
          bestDx = dx;
          best = rr * nc + cc;
        }
      }
      if (best >= 0 && bestDx <= TILE_W) return best;
    }
  }
  return from;
}

/** Case qui reçoit le focus au départ : la capitale du joueur, sinon sa première case, sinon la première case utilisable. */
function firstFocus(state, player) {
  const cap = state.cells.findIndex((c) => c.owner === player && c.building === 'capitale');
  if (cap >= 0) return cap;
  const own = state.cells.findIndex((c) => c.owner === player);
  return own >= 0 ? own : state.cells.findIndex((c) => !c.hole);
}

const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Ordres des touches 1, 2 et 3 selon les règles. */
const ORDER_KEYS = { blocs: ['recruit', 'farm', 'tower'], conseil: ['assault', 'village', 'fort'] };

/** Raccourcis : 1, 2, 3 = les trois ordres, F finir la vague, Z annuler, Échap désarmer. */
const SHORTCUTS = {
  1: { action: 'arm', index: 0 },
  2: { action: 'arm', index: 1 },
  3: { action: 'arm', index: 2 },
  f: { action: 'finish' },
  z: { action: 'undo' },
  Escape: { action: 'cancel' },
};

function shortcutFor(e) {
  if (e.altKey) return null;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return SHORTCUTS.z;
  if (e.ctrlKey || e.metaKey) return null;
  return SHORTCUTS[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? null;
}

__exp.moveFocus = moveFocus;
__exp.firstFocus = firstFocus;
__exp.ARROWS = ARROWS;
__exp.ORDER_KEYS = ORDER_KEYS;
__exp.SHORTCUTS = SHORTCUTS;
__exp.shortcutFor = shortcutFor;
});

__def("src/ui/screens.js", function (__exp, __req) {
// Écrans hors partie : titre, nouvelle partie, informations, règles, réglages.
const { LEVELS } = __req("src/ai/levels.js");
const { SIZES, DEFAULTS } = __req("src/ui/settings.js");
const { MIN_PLAYERS, MAX_PLAYERS, VERSION } = __req("src/engine/index.js");
const { esc } = __req("src/render/map.js");

const opt = (value, label, current) => `<option value="${value}"${value === current ? ' selected' : ''}>${label}</option>`;

// Rosace de la carte, tracée une fois derrière l'emblème.
const ROSACE =
  `<svg class="trace" viewBox="-310 -310 620 620" aria-hidden="true" focusable="false">` +
  `<circle r="300" pathLength="1"/><polygon points="0,-300 260,150 -260,150" pathLength="1"/><polygon points="0,300 -260,-150 260,-150" pathLength="1"/>` +
  `<rect x="-212" y="-212" width="424" height="424" pathLength="1"/></svg>`;

/** Leçons : en tête du menu tant qu'aucune n'a été ouverte, puis parmi les autres choix. */
const lessonButton = (cls) => `<button type="button" class="${cls}" data-action="lesson" data-lesson="1">Apprendre à jouer</button>`;

const titleScreen = ({ canResume, settings = DEFAULTS }) =>
  `<section class="ecran ecran-titre" aria-labelledby="t"><div class="embleme">${ROSACE}<img src="src/assets/icon.svg" alt="" width="160" height="160" /></div><h1 id="t" tabindex="-1" class="title-xl">HexRect</h1>` +
  `<p class="sous-titre">Vingt-deux vagues, une île, un seul vainqueur.</p>` +
  (settings.lessonSeen ? '' : `<p class="aide">Première partie ? Commencez par les leçons.</p>`) +
  `<div class="menu">${settings.lessonSeen ? '' : lessonButton('finir')}<button type="button" class="${settings.lessonSeen ? 'finir' : 'secondaire'}" data-action="screen" data-screen="partie">Nouvelle partie</button>` +
  `<button type="button" class="secondaire" data-action="resume"${canResume ? '' : ' disabled'}>Reprendre</button>` +
  (settings.lessonSeen ? lessonButton('secondaire') : '') +
  `<button type="button" class="secondaire" data-action="screen" data-screen="settings">Réglages</button></div></section>` +
  `<button type="button" class="secondaire bouton-info" data-action="screen" data-screen="info" aria-label="Informations et règles"><span aria-hidden="true">i</span></button>`;

// Schéma de la coupure : un bloc de cinq cases tenu par sa case de liaison (losange).
const hex = (k) => `<polygon points="20,2 38,13 38,35 20,46 2,35 2,13" transform="translate(${k * 38} 0)" style="fill:var(--house-2);stroke:var(--surface);stroke-width:2"/>`;
const CUT_DIAGRAM =
  `<figure class="schema"><svg viewBox="0 0 192 48" role="img" aria-label="Bloc de cinq cases en ligne ; la case du milieu porte un losange doré : c’est la liaison.">` +
  `${[0, 1, 2, 3, 4].map(hex).join('')}<path d="M96 14l9 10-9 10-9-10z" style="fill:var(--gold);stroke:var(--surface);stroke-width:2"/></svg>` +
  `<figcaption>Prenez la case au losange : le bloc est coupé en deux.</figcaption></figure>`;

// Raccourcis : dans les règles et dans les informations.
const KEYBOARD = `<h2>Clavier</h2><p>Tab entre dans la carte ; les flèches passent d’une case à l’autre ; Entrée ou Espace touche la case. 1, 2, 3 : les trois ordres (Recrue, Ferme, Tour, ou Assaut, Village, Fort). F : finir la vague. Z : annuler la dernière action du tour. Échap : désarmer l’ordre ou lâcher l’unité.</p>`;

const rulesScreen = ({ standalone = false } = {}) =>
  `<section class="ecran ecran-texte" aria-labelledby="r"><h1 id="r" tabindex="-1" class="title-panel">Règles</h1>` +
  `<p>Deux jeux de règles, au choix avant la partie : Blocs, décrit d’abord, et Conseil, plus rapide, décrit ensuite. Départs et équipes sont communs.</p>` +
  `<h2>But</h2><p>Garder une capitale et le plus de cases à la fin de la vague 22, ou rester le dernier ordre en vie.</p>` +
  `<h2>Départ et équipes</h2><p>De 2 à 6 équipes : vous et 1 à 5 ordres adverses, chacun pour soi.</p><p>Bases : chaque ordre a une capitale, 4 cases et un Apprenti ; le reste de l’île est libre.</p><p>Répartition : toutes les cases sont partagées au hasard, à parts égales. Personne n’a d’unité, et chaque groupe de 2 cases ou plus a sa capitale et sa caisse. Pour compenser l’avantage de jouer tôt, les premiers ordres commencent avec quelques caisses vides.</p>` +
  `<h2>Blocs et caisse</h2><p>Vos cases connectées forment un bloc, avec une capitale et une caisse (60 pièces au plus).</p><p>Chaque case rapporte 1 pièce, chaque ferme 4 de plus. Les unités et les tours coûtent un entretien à chaque vague.</p><p>Si la caisse ne suffit pas, c’est la faillite : la caisse tombe à 0 et l’unité la plus forte disparaît.</p>` +
  `<h2>Unités et combat</h2><p>Apprenti, Adepte, Maître, Grand Maître : rangs 1 à 4. Une unité se déplace librement dans son bloc et attaque une fois par vague une case qui touche le bloc.</p><p>Il faut une force strictement supérieure à la défense : le plus fort entre l’unité, la capitale (1) ou la tour (2) sur la case et ses voisines, multiplié par le coefficient de la vague.</p><p>Deux unités fusionnent jusqu’au rang 4.</p>` +
  `<h2>Coupure</h2><p>Prendre une case de liaison (losange doré) coupe un bloc ennemi : le morceau sans capitale en reçoit une neuve, à caisse vide. Un bloc d’une seule case n’a pas de capitale et ses unités désertent.</p>` +
  CUT_DIAGRAM +
  `<h2>Phases</h2><p>Phase 1 (vagues 1 à 7) : entretien +20 %, défense −10 %. Phase 2 (8 à 14) : entretien normal, défense +20 %. Phase 3 (15 à 21) : entretien −10 %, défense normale. Finale (22) : entretien +50 %, défense −20 % ; la cascade purge les blocs en déficit pendant 3 tours, puis le classement tranche : les ordres en faillite passent derrière les autres, puis le plus de cases l’emporte.</p>` +
  `<h2>Règles « Conseil »</h2><p>Ni unité, ni bloc, ni entretien : une seule bourse, et tout s’achète. Le but est d’être le dernier ordre en vie, ou d’avoir le plus de cases à la fin de la vague 22.</p>` +
  `<p>Revenu : 1 pièce par case et par vague, 3 avec un village. À la première vague, les premiers à jouer touchent moins.</p>` +
  `<p>Assaut : touchez une case voisine pour lui retirer 1 point de résistance. Une case libre en a 1, une case occupée 2, une case fortifiée 4. À zéro, elle est à vous. Les points perdus ne reviennent pas, et le hasard n’intervient jamais.</p>` +
  `<p>Un assaut coûte 1 pièce, puis 1 de plus tous les 4 assauts du même tour. Un village coûte 2 pièces et reste debout quand la case est prise. Un fort coûte 3 pièces et disparaît avec la prise.</p>` +
  KEYBOARD +
  (standalone
    ? `<a class="secondaire lien" href="index.html">Jouer à HexRect</a>`
    : `<button type="button" class="secondaire" data-action="screen" data-screen="info">Retour</button>`) +
  `</section>`;

/** Écran « Nouvelle partie » : tous les choix qui valent pour la partie à créer, puis le lancement. */
const newGameScreen = (s) =>
  `<section class="ecran ecran-partie" aria-labelledby="p"><h1 id="p" tabindex="-1" class="title-panel">Nouvelle partie</h1>` +
  `<form class="reglages" data-form="partie">` +
  `<label>Règles<select name="rules">${opt('blocs', 'Blocs : unités, caisses et entretien', s.rules)}${opt('conseil', 'Conseil : une bourse, assauts et bâtiments', s.rules)}</select></label>` +
  `<label>Départ<select name="mode">${opt('classique', 'Bases : un camp chacun, îles libres', s.mode)}${opt('repartition', 'Répartition : toute la carte partagée', s.mode)}</select></label>` +
  `<label>Équipes<select name="players">${Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, k) => k + MIN_PLAYERS).map((n) => opt(n, `${n} équipes (vous contre ${n - 1} IA)`, s.players)).join('')}</select></label>` +
  `<label>Difficulté des ordres adverses<select name="level">${Object.keys(LEVELS).map((k) => opt(k, k[0].toUpperCase() + k.slice(1), s.level)).join('')}</select></label>` +
  `<label>Graine de la carte (vide = au hasard)<input name="seed" inputmode="numeric" pattern="[0-9]*" value="${String(s.seed).replace(/"/g, '')}" /><small class="aide">Même graine = même carte. Pour rejouer ou partager une partie.</small></label>` +
  `<label>Taille de la carte<select name="size">${opt('auto', 'Automatique (selon l’écran)', s.size)}${Object.entries(SIZES).map(([k, [c, l]]) => opt(k, `${k[0].toUpperCase() + k.slice(1)} (${c} × ${l})`, s.size)).join('')}</select></label>` +
  `</form><div class="actions"><button type="button" class="secondaire" data-action="screen" data-screen="title">Retour</button>` +
  `<button type="button" class="finir" data-action="new-game">Lancer la partie</button></div></section>`;

/** Bouton « i » du menu : règles, clavier et version. */
const infoScreen = () =>
  `<section class="ecran ecran-texte" aria-labelledby="i"><h1 id="i" tabindex="-1" class="title-panel">Informations</h1>` +
  `<div class="menu"><button type="button" class="secondaire" data-action="screen" data-screen="rules">Règles du jeu</button></div>` +
  KEYBOARD +
  `<p class="aide">HexRect, version ${VERSION}</p>` +
  `<div class="actions"><button type="button" class="secondaire" data-action="screen" data-screen="title">Retour</button></div></section>`;

/** Réglages valables partout, puis l'import. `message` : fichier refusé. */
const settingsScreen = (s, message = '') =>
  `<section class="ecran ecran-texte" aria-labelledby="s"><h1 id="s" tabindex="-1" class="title-panel">Réglages</h1>` +
  `<p class="aide">Enregistrés automatiquement.</p>` +
  `<form class="reglages" data-form="settings">` +
  `<label><span>Volume des sons : <output>${s.volume}</output> %</span><input type="range" name="volume" min="0" max="100" step="5" value="${s.volume}" aria-label="Volume des sons" /></label>` +
  `<label class="case"><input type="checkbox" name="music"${s.music ? ' checked' : ''} /> Musique discrète</label>` +
  `<label class="case"><input type="checkbox" name="reducedMotion"${s.reducedMotion ? ' checked' : ''} /> Mouvement réduit</label>` +
  `<label class="case"><input type="checkbox" name="tutorial"${s.tutorial ? ' checked' : ''} /> Conseils des premières vagues</label>` +
  `</form><h2>Sauvegarde</h2><div class="menu"><button type="button" class="secondaire" data-action="import">Importer une partie</button>` +
  `<input type="file" class="sr" accept=".json,application/json" data-import tabindex="-1" aria-label="Fichier de partie à importer" />` +
  `<p class="erreur" role="alert">${esc(message)}</p></div>` +
  `<div class="actions"><button type="button" class="secondaire" data-action="screen" data-screen="title">Retour</button></div></section>`;

__exp.titleScreen = titleScreen;
__exp.rulesScreen = rulesScreen;
__exp.newGameScreen = newGameScreen;
__exp.infoScreen = infoScreen;
__exp.settingsScreen = settingsScreen;
});

__def("src/ui/motion.js", function (__exp, __req) {
// Mouvement : ce qu'il faut animer à chaque dessin. Les animations elles-mêmes sont en CSS (map.css, ui.css).

/** Temps d'affichage d'un ordre adverse, en ms : même valeur que `--dur-turn` (tokens.css). */
const TURN_MS = 750;

/** Ajoute aux effets en attente ceux des événements du moteur : cases perdues, coupées, entamées, refusées. */
function addEffects(fx, events) {
  const out = { ...fx, lost: new Set(fx.lost), cut: new Set(fx.cut), hit: new Set(fx.hit) };
  for (const e of events) {
    if (e.type === 'desertion') out.lost.add(e.cell);
    for (const i of e.purged ?? []) out.lost.add(i);
    if (e.type === 'coupure') out.cut.add(e.cell);
    if (e.type === 'assaut') out.hit.add(e.cell);
    if (e.type === 'refus') out.refused = e.action.to ?? e.action.cell;
  }
  return out;
}

const text = (root, s) => root.querySelector(s)?.textContent;
const read = (root) => ({
  wave: text(root, '.wave'),
  cash: text(root, '.caisse'),
  line: text(root, '.journal-liste .recent'),
  gauge: root.querySelector('.rempli')?.style.width,
  armed: root.querySelector(".ordre[aria-pressed='true']")?.dataset.order,
  cells: [...root.querySelectorAll('.maison .cases')].map((el) => el.textContent),
});

/** Relève l'interface avant un dessin ; la fonction rendue marque, après le dessin, ce qui a changé. */
function watchHud(root) {
  const before = read(root);
  return () => {
    if (before.wave === undefined) return; // premier dessin : rien à comparer
    const after = read(root);
    const mark = (s, cls = 'change') => root.querySelector(s)?.classList.add(cls);
    if (after.wave !== before.wave) mark('.frieze');
    if (after.cash !== before.cash) mark('.caisse');
    if (after.line !== before.line) mark('.journal-liste .recent');
    if (after.armed && after.armed !== before.armed) mark(".ordre[aria-pressed='true']");
    if (after.gauge && before.gauge && after.gauge !== before.gauge) {
      root.querySelector('.rempli').style.setProperty('--de', before.gauge);
      mark('.rempli');
    }
    root.querySelectorAll('.maison .cases').forEach((el, k) => {
      if (el.textContent !== before.cells[k]) el.classList.add('change');
    });
  };
}

__exp.TURN_MS = TURN_MS;
__exp.addEffects = addEffects;
__exp.watchHud = watchHud;
});

__def("src/ui/audio.js", function (__exp, __req) {
// Sons et musique discrets, synthétisés avec Web Audio : aucun fichier, aucun réseau.
// Le navigateur n'autorise le son qu'après un geste de l'utilisateur : `unlock()` est appelé au premier clic ou à la première touche.
const SOUND_FOR = {
  prise: 'prise', recrue: 'bati', ferme: 'bati', tour: 'bati', fusion: 'fusion', faillite: 'chute', cascade: 'chute',
  village: 'bati', fort: 'bati', assaut: 'assaut',
  desertion: 'chute', coupure: 'coupure', elimination: 'coupure', refus: 'refus', vague: 'vague', fin: 'fin',
};

// Chaque son est une suite de notes [fréquence en Hz, durée en s, forme d'onde].
const TONES = {
  prise: [[392, 0.07, 'triangle'], [523, 0.12, 'triangle']],
  assaut: [[262, 0.05, 'triangle']],
  bati: [[330, 0.06, 'sine'], [440, 0.1, 'sine']],
  fusion: [[392, 0.06, 'triangle'], [494, 0.06, 'triangle'], [659, 0.12, 'triangle']],
  chute: [[294, 0.12, 'sawtooth'], [220, 0.2, 'sawtooth']],
  coupure: [[523, 0.05, 'square'], [262, 0.18, 'square']],
  refus: [[196, 0.09, 'square']],
  vague: [[262, 0.08, 'sine'], [330, 0.08, 'sine'], [392, 0.14, 'sine']],
  fin: [[392, 0.15, 'sine'], [494, 0.15, 'sine'], [587, 0.15, 'sine'], [784, 0.4, 'sine']],
};

/** Gammes de la musique, une par phase (pentatoniques, en Hz). */
const SCALES = {
  nigredo: [110, 131, 147, 165, 196],
  albedo: [147, 165, 196, 220, 247],
  rubedo: [131, 165, 196, 247, 262],
  cloture: [98, 147, 196, 294, 392],
};
const MOTIF = [0, 2, 1, 3, 2, 4, 3, 1];

/** Sons à jouer pour des événements du moteur : sans doublon, trois au plus. Seuls les événements du joueur ou communs comptent. */
function soundsFor(events, player = 1) {
  const out = [];
  for (const e of events) {
    const who = e.player ?? e.owner;
    if (who !== undefined && who !== player && !['prise', 'coupure', 'elimination'].includes(e.type)) continue;
    const s = SOUND_FOR[e.type];
    if (s && !out.includes(s)) out.push(s);
  }
  return out.slice(0, 3);
}

const clampVolume = (v) => Math.min(100, Math.max(0, Math.round(Number(v) || 0)));

function createAudio(win = globalThis) {
  const Ctx = win.AudioContext ?? win.webkitAudioContext;
  let ctx = null;
  let master = null;
  let volume = 0;
  let music = false;
  let phase = 'nigredo';
  let step = 0;
  let timer = null;

  const level = () => (volume / 100) * 0.3;

  function note(freq, start, dur, type, gain = 1) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function tick() {
    if (!ctx || !music || volume === 0) return;
    const scale = SCALES[phase] ?? SCALES.nigredo;
    note(scale[MOTIF[step % MOTIF.length]], ctx.currentTime, 2.4, 'sine', 0.35);
    step++;
  }

  function sync() {
    if (timer) {
      win.clearInterval(timer);
      timer = null;
    }
    if (ctx && music && volume > 0) {
      tick();
      timer = win.setInterval(tick, 3200);
    }
    if (master) master.gain.value = level();
  }

  return {
    /** À appeler lors d'un geste de l'utilisateur. Sans effet si le son n'est pas disponible. */
    unlock() {
      if (!Ctx || ctx) return ctx?.resume?.();
      try {
        ctx = new Ctx();
        master = ctx.createGain();
        master.connect(ctx.destination);
        sync();
      } catch {
        ctx = null;
      }
    },
    play(name) {
      if (!ctx || volume === 0 || !TONES[name]) return;
      let t = ctx.currentTime;
      for (const [freq, dur, type] of TONES[name]) {
        note(freq, t, dur + 0.05, type);
        t += dur;
      }
    },
    setVolume(v) {
      volume = clampVolume(v);
      sync();
    },
    setMusic(on) {
      music = Boolean(on);
      sync();
    },
    setPhase(p) {
      phase = p;
    },
    get state() {
      return { unlocked: Boolean(ctx), volume, music, playing: Boolean(timer) };
    },
  };
}

__exp.TONES = TONES;
__exp.SCALES = SCALES;
__exp.soundsFor = soundsFor;
__exp.clampVolume = clampVolume;
__exp.createAudio = createAudio;
});

__def("src/ui/save.js", function (__exp, __req) {
// Sauvegarde d'une partie : format JSON versionné, validation stricte, stockage (localStorage) et fichiers.
const { VERSION, STATE_VERSION, LAST_WAVE, MODES, RULES, MIN_PLAYERS, MAX_PLAYERS } = __req("src/engine/index.js");
const { LEVELS } = __req("src/ai/levels.js");

const SAVE_KEY = 'hexrect.save';
const FORMAT = 'hexrect-save';
const SAVE_VERSION = 2; // 2 : règles de la partie (`state.rules`) ; les parties en version 1 sont refusées

/** Instantané d'une partie à reprendre (tour du joueur 1, partie non terminée). */
function makeSave(game, settings, now = new Date()) {
  return {
    format: FORMAT,
    version: SAVE_VERSION,
    engine: VERSION,
    savedAt: now.toISOString(),
    seed: game.state.seed,
    level: game.level ?? settings.level,
    state: game.state,
    journal: game.log.slice(0, 30),
  };
}

const isInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

/** Renvoie un message d'erreur en français, ou null si la sauvegarde est exploitable. */
function validateSave(save) {
  if (!save || typeof save !== 'object') return 'Fichier illisible.';
  if (save.format !== FORMAT) return "Ce fichier n'est pas une partie HexRect.";
  if (save.version === 1) return "Cette partie vient d'une ancienne version de HexRect et ne peut plus être reprise.";
  if (save.version !== SAVE_VERSION) return `Version de sauvegarde inconnue (${save.version}).`;
  if (save.level !== undefined && !Object.hasOwn(LEVELS, save.level)) return 'Niveau inconnu.';
  if (save.journal !== undefined && !(Array.isArray(save.journal) && save.journal.every((l) => l && typeof l === 'object'))) return 'Journal invalide.';
  const s = save.state;
  if (!s || typeof s !== 'object') return 'La partie est absente du fichier.';
  if (s.version !== STATE_VERSION) return `Version de partie inconnue (${s.version}).`;
  const n = Array.isArray(s.players) ? s.players.length : 0;
  if (!isInt(n, MIN_PLAYERS, MAX_PLAYERS) || s.players.some((p, k) => p !== k + 1) || s.eliminated?.length !== n + 1) return 'Liste des ordres invalide.';
  if (!RULES.includes(s.rules)) return 'Règles de partie inconnues.';
  if (s.mode !== undefined && !MODES.includes(s.mode)) return 'Mode de départ inconnu.';
  if (!isInt(s.nc, 5, 40) || !isInt(s.nl, 5, 40)) return 'Taille de carte invalide.';
  if (!Array.isArray(s.cells) || s.cells.length !== s.nc * s.nl) return 'Le nombre de cases ne correspond pas à la carte.';
  const buildings = s.rules === 'conseil' ? ['village', 'fort'] : ['capitale', 'ferme', 'tour'];
  for (const c of s.cells) {
    if (!c || typeof c.hole !== 'boolean' || !isInt(c.owner, 0, n) || !isInt(c.cash, 0, 60) || !isInt(c.wear, 0, 3)) return 'Une case est invalide.';
    if (c.building !== null && !buildings.includes(c.building)) return 'Un bâtiment est invalide.';
    if (c.unit !== null && !(c.unit && isInt(c.unit.rank, 1, 4) && typeof c.unit.attacked === 'boolean')) return 'Une unité est invalide.';
  }
  for (const k of ['eliminated', 'insolvent', 'farmSeq', 'purse']) if (!Array.isArray(s[k]) || s[k].length !== n + 1) return `Champ « ${k} » invalide.`;
  if (s.purse.some((n) => !isInt(n, 0, 1e6)) || !isInt(s.assaults, 0, 1e6)) return 'Bourse invalide.';
  if (!isInt(s.wave, 1, LAST_WAVE) || !isInt(s.cascade, 0, 3)) return 'Vague invalide.';
  if (!isInt(s.rng, 1, 2147483646)) return 'État aléatoire invalide.';
  if (s.over) return 'Cette partie est terminée.';
  if (s.current !== 1) return "La partie doit reprendre au tour de l'ordre 1 (vous).";
  if (s.eliminated[1]) return 'Votre ordre est déjà éliminé.';
  return null;
}

function saveToStorage(save, storage = globalThis.localStorage) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false; // stockage plein ou indisponible : la partie continue sans sauvegarde
  }
}

/** Sauvegarde valide du stockage, sinon null. */
function loadFromStorage(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    if (!raw) return null;
    const save = JSON.parse(raw);
    return validateSave(save) ? null : save;
  } catch {
    return null;
  }
}

const clearSave = (storage = globalThis.localStorage) => {
  try {
    storage?.removeItem(SAVE_KEY);
  } catch {
    /* rien à effacer */
  }
};

const exportText = (save) => JSON.stringify(save, null, 2);
const exportName = (save) => `hexrect-graine${save.seed}-vague${save.state.wave}.json`;

/** Lit le texte d'un fichier importé : `{ ok: true, save }` ou `{ ok: false, error }`. */
function parseImport(text) {
  let save;
  try {
    save = JSON.parse(text);
  } catch {
    return { ok: false, error: "Ce fichier n'est pas du JSON valide." };
  }
  const error = validateSave(save);
  return error ? { ok: false, error } : { ok: true, save };
}

__exp.SAVE_KEY = SAVE_KEY;
__exp.FORMAT = FORMAT;
__exp.SAVE_VERSION = SAVE_VERSION;
__exp.makeSave = makeSave;
__exp.validateSave = validateSave;
__exp.saveToStorage = saveToStorage;
__exp.loadFromStorage = loadFromStorage;
__exp.clearSave = clearSave;
__exp.exportText = exportText;
__exp.exportName = exportName;
__exp.parseImport = parseImport;
});

__def("src/ui/game.js", function (__exp, __req) {
// Contrôleur : écrans, boucle de partie (vous = ordre 1, une à cinq IA), délégation des clics.
const { createGame, apply, endTurn, analyse, ranking, UNIT_NAMES, isCouncil } = __req("src/engine/index.js");
const { playTurn } = __req("src/ai/index.js");
const { createMapView } = __req("src/render/view.js");
const { computeTargets, councilTargets } = __req("src/render/targets.js");
const { phaseKey, describeCell } = __req("src/render/map.js");
const { formatOf, isCompact } = __req("src/ui/format.js");
const { loadSettings, saveSettings, seedFrom, sizeFor } = __req("src/ui/settings.js");
const { bandeau, jauge, maisons, ordres, boutonFinir, boutonAnnuler, outils, journal, legende, conseil, panneauFin, panneauLecon, outilsLecon, cartonPhase, activeBlock, orderCosts, orderDefs } = __req("src/ui/components.js");
const { lessonById, nextLesson, startLesson, advance, instruction, hintCell, isComplete } = __req("src/tutorial/lessons.js");
const { moveFocus, firstFocus, ARROWS, ORDER_KEYS, shortcutFor } = __req("src/ui/keyboard.js");
const { titleScreen, newGameScreen, infoScreen, rulesScreen, settingsScreen } = __req("src/ui/screens.js");
const { TURN_MS, addEffects, watchHud } = __req("src/ui/motion.js");
const { createAudio, soundsFor, clampVolume } = __req("src/ui/audio.js");
const { makeSave, saveToStorage, loadFromStorage, clearSave, exportText, exportName, parseImport } = __req("src/ui/save.js");

const PLAYER = 1;
const SHOWN_AI = new Set(['prise', 'coupure', 'elimination', 'faillite', 'cascade', 'fin', 'vague', 'phase']);
const SHOWN_YOU = new Set(['refus', 'prise', 'coupure', 'faillite', 'cascade', 'desertion', 'elimination', 'recrue', 'ferme', 'tour', 'fusion', 'bilan', 'fin', 'vague', 'phase', 'assaut', 'village', 'fort']);

/** Ordre armé quand rien n'est choisi : l'assaut en règles « Conseil », aucun sinon. */
const restingOrder = (state) => (isCouncil(state) ? 'assault' : null);

/** Garde, dans le journal, les événements utiles au joueur. */
function journalLines(events, player = PLAYER) {
  return events
    .filter((e) => {
      const who = e.player ?? e.owner;
      if (e.type === 'refus') return true;
      if (who === undefined) return SHOWN_AI.has(e.type);
      return who === player ? SHOWN_YOU.has(e.type) : SHOWN_AI.has(e.type);
    })
    .map((e) => ({ type: e.type, text: e.type === 'coupure' ? `${e.text.replace(/^Coupure : /, '')}!`.replace(/\.!$/, ' !') : e.text }));
}

function startApp(root, env = {}) {
  const win = env.window ?? window;
  let storage = env.storage ?? null;
  try {
    storage ??= win.localStorage;
  } catch {
    /* stockage interdit par le navigateur : on joue sans sauvegarde */
  }
  let settings = loadSettings(storage);
  let screen = 'title';
  let g = null; // partie en cours
  let map = null;
  const audio = createAudio(win);
  audio.setVolume(settings.volume);
  audio.setMusic(settings.music);

  // Le système (« réduire les animations ») l'emporte sur le réglage du jeu.
  const calm = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const motionOn = () => !settings.reducedMotion && !calm?.matches;
  const applyMotion = (el) => { el.dataset.motion = motionOn() ? 'normal' : 'reduced'; };
  let timer = null; // tour adverse en cours d'affichage

  const applyChrome = (el) => {
    applyMotion(el);
    el.dataset.format = formatOf(win.innerWidth, win.innerHeight);
  };

  function showScreen(name, message = '') {
    flushOrders();
    screen = name;
    map = null;
    applyMotion(root);
    delete root.dataset.phase;
    if (name === 'title') root.innerHTML = titleScreen({ canResume: Boolean(loadFromStorage(storage)), settings });
    else if (name === 'partie') root.innerHTML = newGameScreen(settings);
    else if (name === 'info') root.innerHTML = infoScreen();
    else if (name === 'rules') root.innerHTML = rulesScreen();
    else if (name === 'settings') root.innerHTML = settingsScreen(settings, message);
  }

  function mount() {
    screen = 'game';
    root.innerHTML =
      `<div class="game" id="game"><div class="map-wrap"><div class="map-host" id="map"></div><div data-region="phase"></div><div data-region="fin"></div></div>` +
      `<aside class="side"><header class="bandeau" data-region="bandeau"></header><div data-region="maisons"></div>` +
      `<div data-region="jauge"></div><p class="conseil" data-region="conseil"></p><div class="ordres" data-region="ordres"></div>` +
      `<div data-region="finir"></div><div class="sr" role="status" aria-live="polite" data-region="annonce"></div>` +
      `<div class="journal" data-region="journal"></div><div data-region="outils"></div><div data-region="legende"></div></aside></div>`;
    map = createMapView(root.querySelector('#map'));
    draw();
  }

  /** Champs communs à une partie neuve ou reprise ; `open` fait surgir les îles au premier dessin. */
  const fresh = () => ({ selected: null, activeCell: null, kbd: false, history: [], say: '', ended: null, playing: null, fx: { open: true } });

  function newGame() {
    flushOrders();
    const [nc, nl] = sizeFor(settings, formatOf(win.innerWidth, win.innerHeight));
    g = {
      state: createGame({ nc, nl, seed: seedFrom(settings), rules: settings.rules, players: settings.players, mode: settings.mode }),
      level: settings.level,
      ...fresh(),
      log: [{ type: 'vague', text: 'Vague 1 sur 22 : à vous de jouer.' }],
    };
    g.armed = restingOrder(g.state);
    g.focus = firstFocus(g.state, PLAYER);
    saveNow();
    mount();
    showPhase();
  }

  /** Leçon : carte fixe, adversaire immobile, rien n'est sauvegardé (la partie en cours reste intacte). */
  function newLesson(id) {
    const lesson = lessonById(id);
    if (!lesson) return;
    flushOrders();
    if (!settings.lessonSeen) {
      settings = { ...settings, lessonSeen: true };
      saveSettings(settings, storage);
    }
    g = { state: lesson.start(), level: settings.level, ...fresh(), lesson: startLesson(id), signals: [], log: [{ type: 'vague', text: `Leçon ${id} : ${lesson.title}.` }] };
    g.armed = null;
    g.focus = firstFocus(g.state, PLAYER);
    g.say = instruction(g.lesson);
    mount();
  }

  /** Note ce que le joueur vient de faire, pour la leçon en cours. */
  const note = (signal) => { if (g?.lesson) g.signals.push(signal); };

  /** Fait avancer la leçon ; une nouvelle consigne est aussi annoncée aux lecteurs d'écran. */
  function processLesson() {
    if (!g?.lesson) return;
    let changed = false;
    for (const signal of g.signals) {
      const r = advance(g.lesson, signal);
      g.lesson = r.progress;
      changed ||= r.changed;
    }
    g.signals = [];
    if (!changed || isComplete(g.lesson)) return;
    g.armed = restingOrder(g.state); // nouvelle consigne : l'ordre armé pour la précédente est retiré
    g.say = [g.say, instruction(g.lesson)].filter(Boolean).join(' ');
  }

  /** Reprend une partie (stockage ou fichier importé). */
  function loadGame(save) {
    flushOrders();
    g = {
      state: save.state,
      level: save.level ?? settings.level,
      ...fresh(),
      armed: restingOrder(save.state),
      focus: firstFocus(save.state, PLAYER),
      log: save.journal ?? [],
    };
    saveNow();
    mount();
  }

  function saveNow() {
    if (g?.lesson) return; // une leçon ne remplace jamais la sauvegarde
    if (g && !g.state.over && !g.ended) saveToStorage(makeSave(g, settings), storage);
    else clearSave(storage);
  }

  function exportGame() {
    flushOrders(); // un export se reprend à votre tour
    if (g.state.over || g.ended) return draw(); // finie pendant les tours adverses : plus rien à reprendre
    const save = makeSave(g, settings);
    const url = win.URL.createObjectURL(new win.Blob([exportText(save)], { type: 'application/json' }));
    const a = win.document.createElement('a');
    a.href = url;
    a.download = exportName(save);
    a.click();
    win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
    g.say = 'Partie exportée.';
    draw();
  }

  async function importFile(file) {
    const r = parseImport(await file.text());
    if (r.ok) loadGame(r.save);
    else {
      showScreen('settings', r.error);
      root.querySelector('[data-action="import"]').focus(); // le message est juste dessous
    }
  }

  const region = (name) => root.querySelector(`[data-region="${name}"]`);

  /** Remet le focus sur le bouton ou la case que le dessin vient de recréer. */
  function restoreFocus(d) {
    if (d?.cell) root.querySelector(`[data-cell="${d.cell}"]`)?.focus({ preventScroll: true });
    else if (d?.action) root.querySelector(`[data-action="${d.action}"]${d.order ? `[data-order="${d.order}"]` : ''}`)?.focus({ preventScroll: true });
  }

  function showPhase() {
    if (motionOn()) region('phase').innerHTML = cartonPhase(g.state);
  }

  function draw() {
    if (screen !== 'game' || !g) return;
    const { state, fx } = g;
    g.fx = {};
    const focused = win.document?.activeElement?.dataset;
    const markHud = watchHud(root);
    const phaseBefore = root.dataset.phase;
    const game = root.querySelector('#game');
    applyChrome(game);
    game.dataset.phase = phaseKey(state.wave);
    root.dataset.phase = game.dataset.phase;
    audio.setPhase(game.dataset.phase);
    const format = game.dataset.format;
    const motion = motionOn();
    const active = activeBlock(state, PLAYER, g.activeCell);
    const mine = state.current === PLAYER && !g.ended && !state.over;
    let targets;
    if (mine && isCouncil(state)) targets = councilTargets(state, PLAYER, g.armed);
    else if (mine && g.selected != null) targets = computeTargets(state, PLAYER, g.selected);
    region('bandeau').innerHTML = bandeau(state);
    region('maisons').innerHTML = maisons(state, format, g.playing);
    region('jauge').innerHTML = jauge(state, active);
    region('conseil').textContent = g.lesson ? instruction(g.lesson) : conseil(state, { tutorial: settings.tutorial, armed: g.armed, selected: g.selected, compact: isCompact(format) });
    region('ordres').innerHTML = ordres(state, active, g.armed, format);
    region('finir').innerHTML = boutonFinir(state, g.playing) + boutonAnnuler(g.history.length > 0 && mine);
    region('annonce').textContent = g.say;
    region('journal').innerHTML = journal(g.log, format);
    region('outils').innerHTML = g.lesson ? outilsLecon(g.lesson.id) : outils(calm?.matches ? null : motion, !state.over && !g.ended);
    region('legende').innerHTML = legende(format, state);
    // La carte est dessinée en dernier : elle mesure la place laissée par le reste de l'écran.
    map.update(state, {
      selected: g.selected ?? undefined, armed: g.armed, focus: g.focus, targets, perspective: PLAYER,
      hint: g.lesson && !g.ended ? hintCell(g.lesson, { state, selected: g.selected, armed: g.armed }) ?? undefined : undefined,
      fx: motion ? fx : { still: true },
      spin: motion && !state.over && !g.ended ? (g.playing ? 'fast' : 'slow') : null,
    });
    if (motion) markHud();
    if (phaseBefore && phaseBefore !== root.dataset.phase && !fx.still) showPhase();
    restoreFocus(focused);
    if (g.kbd && !state.over && !g.ended) root.querySelector(`[data-cell="${g.focus}"]`)?.focus({ preventScroll: true });
    const over = state.over ?? g.ended;
    const wasOpen = region('fin').firstChild !== null;
    if (over?.reason === 'lecon') region('fin').innerHTML = panneauLecon(lessonById(g.lesson.id), nextLesson(g.lesson.id), !wasOpen);
    else region('fin').innerHTML = over ? panneauFin(state, over.reason, over.winner, !wasOpen) : '';
    if (over && !wasOpen) region('fin').querySelector('button')?.focus();
  }

  const pushLog = (events) => {
    g.fx = addEffects(g.fx, events);
    soundsFor(events, PLAYER).forEach((n) => audio.play(n));
    g.log = [...journalLines(events).reverse(), ...g.log].slice(0, 30);
  };

  /** Joue une action du joueur ; la mémorise pour l'annulation si elle réussit. */
  function play(action) {
    const before = g.state;
    const r = apply(g.state, PLAYER, action);
    note({ type: 'action', action, ok: r.ok, events: r.events, state: before });
    if (r.ok) {
      g.history.push({ state: g.state, activeCell: g.activeCell });
      if (action.type === 'move') g.fx.move = { from: action.from, to: action.to, rank: g.state.cells[action.from].unit.rank };
      g.state = r.state;
    }
    pushLog(r.events);
    if (r.ok) saveNow();
    return r;
  }

  function select(i) {
    g.selected = i;
    g.armed = null;
    g.activeCell = i;
    const n = computeTargets(g.state, PLAYER, i);
    g.say = `${UNIT_NAMES[g.state.cells[i].unit.rank]} choisi, ${n.own.size + n.enemy.size} cases possibles dont ${n.enemy.size} à prendre.`;
    note({ type: 'select', cell: i });
  }

  function onCell(i) {
    const { state } = g;
    g.focus = i;
    g.say = '';
    if (state.over || g.ended || state.current !== PLAYER) return;
    const c = state.cells[i];
    if (isCouncil(state)) {
      onCouncilCell(i);
      draw();
      return;
    }
    const ownUnit = c.owner === PLAYER && c.unit;
    if (g.armed && !(ownUnit && g.armed !== 'recruit')) {
      const r = play({ type: g.armed, cell: i });
      if (r.ok) g.activeCell = i; // la jauge suit le bloc qui vient de payer
      g.say = r.ok ? r.events.at(-1)?.text ?? '' : r.reason;
    } else if (g.selected != null && g.selected !== i) {
      const move = { type: 'move', from: g.selected, to: i };
      if (analyse(state, PLAYER, move).ok) {
        const r = play(move);
        g.say = r.events[0]?.text ?? '';
        g.selected = null;
      } else if (ownUnit) select(i);
      else {
        const refus = apply(state, PLAYER, move);
        g.say = refus.reason;
        pushLog(refus.events);
        note({ type: 'action', action: move, ok: false, events: refus.events, state });
      }
    } else if (g.selected === i) {
      g.selected = null;
      g.say = 'Unité relâchée.';
    } else if (ownUnit) select(i);
    else if (c.owner === PLAYER) {
      g.activeCell = i;
      g.say = 'Bloc choisi pour la jauge.';
    }
    processLesson();
    draw();
  }

  /** Règles « Conseil » : toucher une case exécute l'ordre armé. */
  function onCouncilCell(i) {
    const own = g.state.cells[i].owner === PLAYER;
    if (g.armed === 'assault' && own) {
      g.say = describeCell(g.state, i);
      return;
    }
    const r = play({ type: g.armed, cell: i });
    g.say = r.ok ? r.events.at(-1).text : r.reason;
  }

  function arm(order) {
    if (!g || g.state.over || g.state.current !== PLAYER) return;
    g.armed = g.armed === order ? restingOrder(g.state) : order;
    g.selected = null;
    const cost = orderCosts(g.state, PLAYER, activeBlock(g.state, PLAYER, g.activeCell))[order];
    g.say = g.armed ? `Ordre armé : ${orderDefs(g.state).find((o) => o.id === g.armed).name}, ${cost} pièce${cost > 1 ? 's' : ''}. Touchez une case.` : 'Ordre retiré.';
    draw();
  }

  function undo() {
    if (!g || !g.history.length || g.state.current !== PLAYER || g.state.over) return;
    const last = g.history.pop();
    g.state = last.state;
    g.activeCell = last.activeCell;
    g.selected = null;
    g.armed = restingOrder(g.state);
    g.say = 'Dernière action annulée.';
    g.fx = { still: true }; // un retour en arrière ne se rejoue pas à l'envers
    g.log = [{ type: 'annule', text: 'Dernière action annulée.' }, ...g.log];
    saveNow();
    draw();
  }

  function cancel() {
    if (!g) return;
    if (g.armed !== restingOrder(g.state) || g.selected != null) {
      g.armed = restingOrder(g.state);
      g.selected = null;
      g.say = 'Annulé.';
      draw();
    }
  }

  const othersLeft = () => !g.state.over && g.state.current !== PLAYER && !g.state.eliminated[PLAYER];

  function playOrder() {
    g.playing = g.state.current;
    const r = playTurn(g.state, { level: g.level ?? settings.level });
    g.state = r.state;
    pushLog(r.events);
  }

  function closeWave() {
    if (!g.state.over && g.state.eliminated[PLAYER]) {
      g.ended = { reason: 'chute', winner: ranking(g.state)[0].owner };
    }
    g.fx.turn = true;
    saveNow();
  }

  /** Joue un ordre adverse, le montre TURN_MS, puis passe au suivant. Votre tour reprend dès que le dernier a joué. */
  function nextOrder() {
    timer = null;
    if (othersLeft()) {
      playOrder();
      if (!othersLeft()) closeWave();
      timer = win.setTimeout(nextOrder, TURN_MS);
    } else g.playing = null;
    draw();
  }

  /** Termine d'un coup les tours adverses encore à montrer. */
  function flushOrders() {
    win.clearTimeout(timer);
    const pending = timer !== null;
    timer = null;
    if (!pending) return;
    if (othersLeft()) {
      while (othersLeft()) playOrder();
      closeWave();
    }
    g.playing = null;
  }

  function finishWave() {
    if (!g || g.state.over || g.ended) return;
    if (g.lesson) return finishLessonWave();
    const skip = g.state.current !== PLAYER;
    flushOrders();
    if (!skip) {
      g.selected = null;
      g.armed = restingOrder(g.state);
      g.history = [];
      g.say = '';
      const r = endTurn(g.state);
      g.state = r.state;
      pushLog(r.events);
      if (motionOn() && othersLeft()) return nextOrder();
      while (othersLeft()) playOrder();
      g.playing = null;
      closeWave();
    }
    draw();
  }

  /** En leçon, « Finir la vague » clôt la leçon une fois la consigne suivie ; l'adversaire ne joue pas. */
  function finishLessonWave() {
    note({ type: 'finish' });
    processLesson();
    if (isComplete(g.lesson)) {
      g.selected = null;
      g.ended = { reason: 'lecon' };
      g.say = `Leçon ${g.lesson.id} réussie.`;
    } else g.say = `Pas encore. ${instruction(g.lesson)}`;
    draw();
  }

  /** Coupe ou relance les animations, depuis la partie. */
  function toggleMotion() {
    settings = { ...settings, reducedMotion: !settings.reducedMotion };
    saveSettings(settings, storage);
    flushOrders();
    region('phase').innerHTML = '';
    applyMotion(root);
    draw();
  }

  root.addEventListener('click', (e) => {
    const cellEl = e.target.closest('[data-cell]');
    if (cellEl && screen === 'game') return onCell(Number(cellEl.dataset.cell));
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action } = btn.dataset;
    if (action === 'new-game') newGame();
    else if (action === 'resume') {
      const save = loadFromStorage(storage);
      if (save) loadGame(save);
    } else if (action === 'export') exportGame();
    else if (action === 'import') root.querySelector('[data-import]')?.click();
    else if (action === 'screen') {
      showScreen(btn.dataset.screen);
      root.querySelector('h1').focus(); // sinon le focus se perd avec le bouton remplacé
    }
    else if (action === 'lesson') newLesson(Number(btn.dataset.lesson));
    else if (action === 'finish') finishWave();
    else if (action === 'arm') arm(btn.dataset.order);
    else if (action === 'undo') undo();
    else if (action === 'motion') toggleMotion();
  });
  root.addEventListener('animationend', (e) => { if (e.target.matches('.carton')) e.target.remove(); });
  calm?.addEventListener('change', () => { applyMotion(root); draw(); });
  win.addEventListener('pagehide', () => { if (timer !== null) { flushOrders(); draw(); } }); // fermer pendant un tour adverse ne perd pas votre vague

  root.addEventListener('pointerdown', () => { if (g) g.kbd = false; audio.unlock(); }, true);
  // Sur le document : les raccourcis marchent même quand aucun élément du jeu n'a le focus.
  win.document.addEventListener('keydown', (e) => {
    audio.unlock();
    if (screen !== 'game' || !g || e.target.closest('input, select, textarea')) return;
    const cellEl = e.target.closest('[data-cell]');
    if (cellEl && ARROWS.includes(e.key)) {
      e.preventDefault();
      g.focus = moveFocus(g.state, Number(cellEl.dataset.cell), e.key);
      g.kbd = true;
      draw();
      return;
    }
    if (cellEl && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      g.kbd = true;
      onCell(Number(cellEl.dataset.cell));
      return;
    }
    if (g.state.over || g.ended) return;
    const sc = shortcutFor(e);
    if (!sc) return;
    e.preventDefault();
    if (e.target.closest('button') && e.key === 'Escape') g.kbd = true;
    if (sc.action === 'arm') arm(ORDER_KEYS[g.state.rules][sc.index]);
    else if (sc.action === 'finish') finishWave();
    else if (sc.action === 'undo') undo();
    else if (sc.action === 'cancel') cancel();
  });

  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-import]') && e.target.files[0]) return importFile(e.target.files[0]);
    const start = e.target.closest('[data-form="partie"]');
    if (start) {
      const data = new FormData(start);
      settings = {
        ...settings,
        rules: data.get('rules'),
        mode: data.get('mode'),
        players: Number(data.get('players')),
        level: data.get('level'),
        seed: String(data.get('seed') ?? '').replace(/\D/g, ''),
        size: data.get('size'),
      };
      saveSettings(settings, storage);
      return;
    }
    const form = e.target.closest('[data-form="settings"]');
    if (!form) return;
    const data = new FormData(form);
    settings = {
      ...settings,
      reducedMotion: data.get('reducedMotion') === 'on',
      tutorial: data.get('tutorial') === 'on',
      volume: clampVolume(data.get('volume')),
      music: data.get('music') === 'on',
    };
    audio.setVolume(settings.volume);
    audio.setMusic(settings.music);
    form.querySelector('output').textContent = settings.volume;
    saveSettings(settings, storage);
    applyMotion(root);
  });

  // Entrée dans le champ de la graine lance la partie, sans recharger la page.
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.matches('[data-form="partie"]')) newGame();
  });

  // Un seul redessin par image.
  let resizing = false;
  win.addEventListener('resize', () => {
    if (resizing) return;
    resizing = true;
    win.requestAnimationFrame(() => {
      resizing = false;
      draw();
    });
  });
  showScreen('title');
  return { get game() { return g; }, newGame, newLesson, showScreen, onCell, undo, arm, finishWave };
}

__exp.journalLines = journalLines;
__exp.startApp = startApp;
});

__def("src/main.js", function (__exp, __req) {
const { startApp } = __req("src/ui/game.js");

startApp(document.querySelector('#app'));

// Hors ligne : le service worker garde l'application en cache (uniquement en http, https ou localhost).
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}


});

__req("src/main.js");
})();
