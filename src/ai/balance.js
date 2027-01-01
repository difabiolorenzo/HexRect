// Mesures d'équilibrage : une partie IA contre IA instrumentée, puis agrégat sur N parties.
import { createGame, blocksOf, blockStats, capitalOf, ranking, CASH_CAP } from '../engine/index.js';
import { playTurn } from './index.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);

function sample(state) {
  const rows = [];
  for (const owner of state.players) {
    if (state.eliminated[owner]) continue;
    const blocks = blocksOf(state, owner);
    const big = blocks.filter((b) => b.length >= 2);
    rows.push({
      owner,
      cells: sum(blocks.map((b) => b.length)),
      farms: sum(blocks.map((b) => blockStats(state, b).farms)),
      towers: sum(blocks.map((b) => blockStats(state, b).towers)),
      cash: big.map((b) => capitalOf(state, b).cash),
    });
  }
  return rows;
}

/** Joue une partie complète et renvoie ses mesures. */
export function analyzeGame({ seed, level = 'normal', nc = 13, nl = 12, players = 4, mode = 'classique' }) {
  let s = createGame({ nc, nl, seed, players, mode });
  const at = {}; // échantillons au début des vagues 4, 7 et 22
  let hoard = { blocks: 0, capped: 0, cashSum: 0, max: 0 };
  let lastWave = 0;
  for (let k = 0; k < 1000 && !s.over; k++) {
    if (s.wave !== lastWave && s.current === 1) {
      lastWave = s.wave;
      const rows = sample(s);
      if ([4, 7, 22].includes(s.wave)) at[s.wave] = rows;
      if (s.wave < 22) {
        for (const r of rows) for (const c of r.cash) {
          hoard.blocks++;
          hoard.cashSum += c;
          if (c >= CASH_CAP) hoard.capped++;
          hoard.max = Math.max(hoard.max, c);
        }
      }
    }
    s = playTurn(s, { level }).state;
  }
  const rank = ranking(s);
  const final = sample(s);
  const micro = final.flatMap((r) => blocksOf(s, r.owner)).filter((b) => b.length <= 2);
  const leader = (rows, key) => rows && rows.slice().sort((a, b) => b[key] - a[key] || a.owner - b.owner)[0];
  const l7 = leader(at[7], 'cells');
  const f7 = leader(at[7], 'farms');
  const total7 = at[7] ? sum(at[7].map((r) => r.cells)) : 0;
  return {
    seed,
    winner: s.over.winner,
    reason: s.over.reason,
    wave: s.wave,
    aliveAtEnd: rank.filter((r) => r.alive).length,
    solventAtEnd: rank.filter((r) => r.alive && r.solvent).length,
    topGap: rank[0].cells - rank[1].cells,
    microBlocks: micro.length,
    microCells: sum(micro.map((b) => b.length)),
    totalCells: sum(final.map((r) => r.cells)),
    farmsAt7: at[7] ? sum(at[7].map((r) => r.farms)) / at[7].length : null,
    farmLeaderWins: f7 && f7.farms > 0 ? f7.owner === s.over.winner : null,
    leaderAt7Share: l7 ? l7.cells / total7 : null,
    leaderAt7Wins: l7 ? l7.owner === s.over.winner : null,
    hoard,
    cashAt22: at[22] ? at[22].map((r) => sum(r.cash)) : [],
    eliminatedBefore22: s.eliminated.filter(Boolean).length,
  };
}

const avg = (a) => (a.length ? +(sum(a) / a.length).toFixed(2) : null);
const pct = (n, d) => (d ? +((100 * n) / d).toFixed(1) : null);

export function balanceReport({ games = 50, seed = 1, level = 'normal', nc = 13, nl = 12, players = 4, mode = 'classique' } = {}) {
  const rec = Array.from({ length: games }, (_, g) => analyzeGame({ seed: seed + g, level, nc, nl, players, mode }));
  const wins = Array(players).fill(0);
  const reasons = {};
  for (const r of rec) {
    wins[r.winner - 1]++;
    reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
  }
  const farmPlayed = rec.filter((r) => r.farmLeaderWins !== null);
  const snow = rec.filter((r) => r.leaderAt7Wins !== null);
  const hb = sum(rec.map((r) => r.hoard.blocks));
  return {
    level, games, size: `${nc}x${nl}`, players, mode,
    wins, reasons,
    avgWave: avg(rec.map((r) => r.wave)),
    endedByCascadePct: pct(rec.filter((r) => r.reason === 'cascade terminée').length, games),
    endedByLastOrderPct: pct(rec.filter((r) => r.reason === 'dernier ordre en vie').length, games),
    eliminationsBefore22: avg(rec.map((r) => r.eliminatedBefore22)),
    impasse: {
      twoSolventAtEndPct: pct(rec.filter((r) => r.solventAtEnd >= 2).length, games),
      avgTopGapCells: avg(rec.map((r) => r.topGap)),
      gapAtMost2Pct: pct(rec.filter((r) => r.topGap <= 2).length, games),
    },
    microBlocks: { avgPerGame: avg(rec.map((r) => r.microBlocks)), avgCellsSharePct: pct(sum(rec.map((r) => r.microCells)), sum(rec.map((r) => r.totalCells))) },
    farmsNigredo: { avgFarmsPerOrderAt7: avg(rec.map((r) => r.farmsAt7).filter((x) => x !== null)), farmLeaderWinsPct: pct(farmPlayed.filter((r) => r.farmLeaderWins).length, farmPlayed.length) },
    snowball: { avgLeaderCellShareAt7Pct: avg(snow.map((r) => 100 * r.leaderAt7Share)), leaderAt7WinsPct: pct(snow.filter((r) => r.leaderAt7Wins).length, snow.length) },
    hoarding: { blocksAtCapPct: pct(sum(rec.map((r) => r.hoard.capped)), hb), avgCash: avg([sum(rec.map((r) => r.hoard.cashSum)) / (hb || 1)]), maxCash: Math.max(...rec.map((r) => r.hoard.max)), avgCashAt22PerOrder: avg(rec.flatMap((r) => r.cashAt22)) },
  };
}
