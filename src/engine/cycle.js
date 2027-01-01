import { blocksOf, regroup } from './blocks.js';
import { blockStats, settle, upkeepOf } from './economy.js';
import { multipliers, phaseOf } from './cycle-data.js';
import { LAST_WAVE, CASCADE_TURNS } from './constants.js';
import { clone } from './state.js';
import { event, fmt } from './log.js';

export { phaseOf, multipliers };

const activeOrders = (state) => state.players.filter((p) => !state.eliminated[p]);

/** Réveil : les unités du joueur courant peuvent de nouveau attaquer. */
export function wake(state) {
  for (const c of state.cells) if (c.owner === state.current && c.unit) c.unit.attacked = false;
}

/** Classement : survie (capitale et solvabilité), cases, revenu net, puis ordre de jeu inversé. */
export function ranking(state) {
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

export function finish(state, events, reason) {
  const rank = ranking(state);
  state.over = { reason, winner: rank[0].owner, ranking: rank };
  events.push(event(state, 'fin', `Fin de partie (${reason}) : l'ordre ${rank[0].owner} l'emporte (cases ${rank[0].cells}, revenu net ${rank[0].net}).`, { winner: rank[0].owner }));
}

/** Arrêt immédiat s'il ne reste qu'un ordre actif. */
export function checkEnd(state, events) {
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
export function endTurn(state0) {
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
