// PRNG Park-Miller (minimal standard). L'état est un entier : sérialisable, rejouable.
const M = 2147483647;
const A = 16807;

export function normalizeSeed(seed) {
  const s = Math.abs(Math.floor(Number(seed))) % M;
  return s > 0 ? s : 1; // couvre aussi NaN
}

export function createRng(seed = 1) {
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
