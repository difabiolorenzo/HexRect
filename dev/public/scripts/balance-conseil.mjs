// Équilibrage des règles « Conseil », IA contre IA.
// Usage : node dev/public/scripts/balance-conseil.mjs [parties] [niveau] [équipes 2-6] [classique|repartition] [colonnes] [lignes]
// `niveau` accepte une liste (« facile,difficile ») : les ordres la suivent à tour de rôle, décalée d'un cran à chaque partie.
import { createGame, ranking } from '../../../src/engine/index.js';
import { playTurn } from '../../../src/ai/index.js';

const [games = 100, levels = 'normal', players = 4, mode = 'classique', nc = 12, nl = 13] = process.argv.slice(2);
const list = levels.split(',');
const n = Number(players);
const wins = Array(n).fill(0);
const byLevel = Object.fromEntries(list.map((l) => [l, 0]));
let waves = 0;
let last = 0;
let leaderWins = 0;
let leaderGames = 0;
let early = 0;
for (let g = 0; g < Number(games); g++) {
  const levelOf = (p) => list[(p - 1 + g) % list.length];
  let s = createGame({ rules: 'conseil', players: n, mode, nc: Number(nc), nl: Number(nl), seed: g + 1 });
  let leader = null;
  let outBy4 = false;
  while (!s.over) {
    if (s.wave === 7 && !leader) leader = ranking(s)[0].owner;
    s = playTurn(s, { level: levelOf(s.current) }).state;
    if (s.wave < 4 && s.eliminated[1]) outBy4 = true;
  }
  const { winner, reason } = s.over;
  wins[winner - 1]++;
  byLevel[levelOf(winner)]++;
  waves += s.wave;
  if (outBy4) early++;
  if (reason === 'dernier ordre en vie') last++;
  if (leader) { leaderGames++; if (leader === winner) leaderWins++; }
}
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
console.log(JSON.stringify({ players: n, mode, size: `${nc}x${nl}`, wins, byLevel, avgWave: +(waves / games).toFixed(1), eliminationPct: pct(last, games), leaderAt7WinsPct: pct(leaderWins, leaderGames), order1OutBefore4Pct: pct(early, games) }));
