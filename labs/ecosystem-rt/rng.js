// A SEEDED RANDOM NUMBER MAKER: the whole run draws from one of these, in one fixed order, so the same seed always
// gives the same run (the tests check it). Nothing in the simulation may call Math.random.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  let spare = 0, has = false;
  const next = () => {   // mulberry32
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const R = {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (n) => Math.floor(next() * n),
    chance: (p) => next() < p,
    // (a bell curve around 0 with spread 1)
    gauss: () => {
      if (has) { has = false; return spare; }
      let u = 0, v = 0, s = 0;
      do { u = 2 * next() - 1; v = 2 * next() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      const m = Math.sqrt(-2 * Math.log(s) / s);
      spare = v * m; has = true; return u * m;
    },
    get state() { return a; },
  };
  return R;
}
// (a fixed scramble of two whole numbers and a seed to 0..1, for the land's noise)
export function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
