// Usage : node dev/public/scripts/balance.mjs [parties] [niveau] [graine] [petite|moyenne|grande] [équipes 2-6] [classique|repartition]
import { balanceReport } from '../../../src/ai/balance.js';

const [games = 40, level = 'normal', seed = 1, size = 'grande', players = 4, mode = 'classique'] = process.argv.slice(2);
const [nc, nl] = { petite: [9, 8], moyenne: [11, 10], grande: [13, 12] }[size];
const t = Date.now();
console.log(JSON.stringify({ ...balanceReport({ games: Number(games), level, seed: Number(seed), nc, nl, players: Number(players), mode }), ms: Date.now() - t }, null, 1));
