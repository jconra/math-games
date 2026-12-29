// WHEN WHAT HAPPENS as an egg hatches (hatch.js), seconds from the first knock: plain data and sums (tests/hatchview.test.mjs). Set by eye, and free to change but for their order: it rocks, cracks, a piece falls, then the others, a few at each
// push; it lies curled up in what is left of its shell, and breathes; its head comes up, and it looks at you. There it stays (waits) till you pick it up; and only in your hands does it uncurl and stand. DECIDED 2026-12-28 ("It would be so much better if
// it was curled up", "Maybe it can take on the standing/walking pose once you go to pick it up"); every number here a STAND-IN
export const CUE = {
  // pushes from inside: when each is, and how hard. The egg turns a little with each of the first five, till its baby's face is toward the eye; the small ones after that each send some of the shell off
  rocks: [[0.4, 0.6], [1.9, 0.85], [3.4, 1], [4.7, 0.9], [5.8, 1.1], [7.9, 0.42], [9.3, 0.46], [10.8, 0.46], [12.0, 0.36]], turns: 5,
  cheeps: [1.1, 4.1, 8.1, 11.0, 15.0, 21.5, 26.1],
  // the crack runs on: from when, to how much of the shell
  cracks: [[2.1, 0.3], [3.6, 0.62], [4.9, 1]],
  born: 3.0, push: 5.9, hole: 7.0, burst: 8.2, open: 12.8,
  // its head comes up; it looks at you till it is picked up (the clock stands); the eye goes to the side, and your arms reach for it; it is up; you turn with it; it is at your chest, still curled up, and there, seen from near, it uncurls; down again; on the ground
  head: 14.8, waits: 17.2, lift: 17.9, up: 19.0, round: 20.1, arms: 20.9, uncurls: [21.0, 23.3], down: 23.9, ground: 25.6,
  // its legs, after that: [when, how far down it is: 1 lying, 0 standing]
  legs: [[25.6, 0], [26.0, 0.2], [26.5, 0.04], [27.1, 0.3], [27.8, 0]], shake: 28.0, end: 29.9,
};
// while it waits, seconds: it goes on looking so long, puts its head down for so long, and looks again; and longer than `most` it does not wait: you pick it up all the same (nobody has to find a key)
export const WAITS = { looks: 5.5, rests: 2.6, most: 25 };
export const STAGES = [['rocks', 0], ['cracks', 2.1], ['opens', CUE.hole], ['lies', CUE.open], ['looks', CUE.head], ['lift', CUE.waits + 1e-6], ['legs', CUE.ground], ['done', CUE.end]];
export const stageOf = (t) => { let s = 'rocks'; for (const [n, a] of STAGES) if (t >= a) s = n; return s; };
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, LONG = 1.15;
// how far over it leans, ahead and to the side, radians; and how far it has turned by then on its way to where it is seen best, 0 to 1
export function rock(t) { let a = 0, b = 0; for (const [at, k] of CUE.rocks) { const u = (t - at) / LONG; if (u <= 0 || u >= 1) continue; const e = Math.sin(u * Math.PI) ** 1.5 * k; a += Math.sin(u * 25) * 0.085 * e; b += Math.sin(u * 19 + 1) * 0.07 * e; } return [a, b]; }
export const turned = (t) => CUE.rocks.slice(0, CUE.turns).reduce((s, [at]) => s + smooth((t - at - 0.1) / (LONG - 0.2)), 0) / CUE.turns;
// when each of the pieces goes, of n: some at each push, a moment after it began, one after another
export function falls(n) { const P = CUE.rocks.slice(CUE.turns).map(([at]) => at), out = []; for (let i = 0; i < n; i++) { const g = Math.min(P.length - 1, Math.floor(i / n * P.length)), first = Math.ceil(g * n / P.length), k = i - first; out.push(P[g] + 0.32 + k * 0.2 + 0.05 * (i % 2)); } return out; }
// how far its head is up while it waits, s seconds of it: 1 up, looking at you
export function looks(s) { const all = WAITS.looks + WAITS.rests + 1.6, u = s % all; return u < WAITS.looks ? 1 : u < WAITS.looks + 0.8 ? 1 - 0.75 * smooth((u - WAITS.looks) / 0.8) : u < all - 0.8 ? 0.25 : 0.25 + 0.75 * smooth((u - all + 0.8) / 0.8); }
