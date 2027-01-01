// Règles « Conseil » : une bourse par ordre, des assauts et des bâtiments achetés, aucune unité ni bloc.
// Voir l'ADR dans dev/docs/DECISIONS.md. Même contrat que les règles « Blocs » : analyse, apply, endTurn, ranking.
import {
  ASSAULT_COST, ASSAULT_STEP, FIRST_INCOME, FORT_COST, FORT_RESIST, LAST_WAVE, OWNED_RESIST, FREE_RESIST,
  VILLAGE_COST, VILLAGE_INCOME,
} from './constants.js';
import { neighbors } from './hex.js';
import { event } from './log.js';

const no = (reason) => ({ ok: false, reason });
const s = (n) => (n > 1 ? 's' : '');

export const isCouncil = (state) => state.rules === 'conseil';

/** Transforme un départ (« Bases » ou « Répartition ») : ni capitale, ni unité, ni caisse par case. */
export function setupCouncil(state) {
  for (const c of state.cells) Object.assign(c, { building: null, unit: null, cash: 0 });
  state.purse[1] = turnIncome(state, 1);
}

/** Points à retirer avant la prise : la valeur de la case, moins l'usure des assauts déjà subis. */
export function resistanceOf(state, i) {
  const c = state.cells[i];
  return (c.owner ? OWNED_RESIST : FREE_RESIST) + (c.building === 'fort' ? FORT_RESIST : 0) - c.wear;
}

/** Prix du prochain assaut du tour : 1 pièce, puis une de plus tous les 4 assauts. */
export const assaultCost = (state) => ASSAULT_COST + Math.floor(state.assaults / ASSAULT_STEP);

export const councilCosts = (state) => ({ assault: assaultCost(state), village: VILLAGE_COST, fort: FORT_COST });

/** Revenu par vague : une pièce par case, deux de plus par village. */
export const incomeOf = (state, owner) =>
  state.cells.reduce((sum, c) => sum + (c.owner === owner && !c.hole ? 1 + (c.building === 'village' ? VILLAGE_INCOME : 0) : 0), 0);

/** Revenu réellement versé : à la vague 1, les premiers à jouer touchent moins (40 % pour l'ordre 1, 100 % pour le dernier). */
function turnIncome(state, owner) {
  const full = incomeOf(state, owner);
  if (state.wave > 1) return full;
  const share = FIRST_INCOME + ((100 - FIRST_INCOME) * (owner - 1)) / (state.players.length - 1);
  return Math.ceil((full * Math.round(share)) / 100);
}

export function analyseCouncil(state, player, { type, cell }) {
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
export function performCouncil(state, player, action, events) {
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

export function applyCouncil(state0, player, action) {
  const state = structuredClone(state0);
  const events = [];
  const r = performCouncil(state, player, action, events);
  if (!r.ok) return { ok: false, reason: r.reason, state: state0, events: [event(state0, 'refus', r.reason, { player, action })] };
  return { ok: true, state, events };
}

/** Classement : survie, cases, revenu, puis ordre de jeu inversé. */
export function rankingCouncil(state) {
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
export function endTurnCouncil(state0) {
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
