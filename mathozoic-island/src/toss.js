// MEAT TOSSED TO A HUNTER THAT HATCHED WITH YOU ("with a meat eater it makes more sense to leave the food on the ground ... or toss it to them"): the plain sums of it, no page (tests/toss.test.mjs). babies.js has the rest: your arm, the
// pieces, the little one that runs to them.
//   swing(t)                          where your hand is, t seconds after you have turned to it: [ahead, to your left, up], metres from your feet, for somebody of size 1; the pieces leave it at TOSS.lets
//   landsAt({ you, baby, long, free })  where they come down: beside it, not on it, so far that it has to run for them; free(x, z): is that open ground. null: nowhere
//   inAir(from, to, k)                where one is, k 0 to 1 of its way: up over a low arc, and down
//   dropped(s)                        what its last small bounce lifts it, s seconds after it came down
//   bites(t, n)                       it has been at n pieces for t seconds: [how many lie there still, how much of the one at its mouth is left, 1 to 0]
export const TOSS = {
  // seconds: till your hand is back, till it lets go, till your arm is down; how long they fly, how high over the straight way (metres), and so much later each piece leaves than the one before
  back: 0.5, lets: 0.78, ends: 1.15, air: 0.55, high: 0.45, after: 0.07,
  // metres from you: the least; past where it stands; how far to one side of it (radians, as you see it); how far apart the pieces lie
  least: 1.9, past: 0.5, side: 0.5, apart: 0.13,
  // seconds at each piece, and how much of that its last bite takes; how big a piece is, a share of its length, at the least and at the most (metres); how long it is given to get there
  each: 1.25, last: 0.3, piece: [0.14, 0.08, 0.34], waits: 7,
  // how long its head takes to go down to them, and up again; and how far from them its middle stops, a share of its length, by its model (measured: what its mouth reaches with its head down, less the hand's breadth it stops short)
  down: 0.6, nose: (model) => (model === 'TrexBaby' ? 0.4 : 0.27),
  // how many pieces at the most in one go
  most: 3,
};
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const KEYS = [[0, [0.3, -0.16, 1.0]], [TOSS.back, [0.12, -0.2, 0.82]], [TOSS.lets, [0.56, -0.12, 1.16]], [TOSS.ends, [0.5, -0.12, 1.24]]];
export function swing(t) { let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++; const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1], u = clamp((t - t0) / (t1 - t0)), k = i === 1 ? u * u * (1.6 - 0.6 * u) /* (quickest as it lets go) */ : smooth(u); return a.map((v, j) => mix(v, b[j], k)); }
export function landsAt({ you, baby, long = 0.5, free = () => true }) {
  const dx = baby.x - you.x, dz = baby.z - you.z, d = Math.hypot(dx, dz), a0 = d > 0.05 ? Math.atan2(dx, dz) : you.heading || 0, far = Math.max(TOSS.least, d + TOSS.past, long * 0.9 + 1);
  for (const f of [1, 0.75]) for (const s of [1, -1, 1.8, -1.8, 0.2, 2.8, -2.8]) { const a = a0 + s * TOSS.side, x = you.x + Math.sin(a) * far * f, z = you.z + Math.cos(a) * far * f; if (Math.hypot(x - baby.x, z - baby.z) > long * 0.5 + 0.15 && free(x, z)) return { x, z }; }
  return null;
}
export const inAir = (from, to, k) => { k = clamp(k); return [mix(from[0], to[0], k), mix(from[1], to[1], k) + TOSS.high * 4 * k * (1 - k), mix(from[2], to[2], k)]; };
export const dropped = (s) => (s > 0 && s < 0.2 ? 0.05 * Math.sin(s / 0.2 * Math.PI) : 0);
export function bites(t, n) { const i = Math.floor(clamp(t, 0, 1e9) / TOSS.each); if (i >= n) return [0, 0]; const u = t - i * TOSS.each; return [n - i, 1 - smooth((u - (TOSS.each - TOSS.last)) / TOSS.last)]; }
// (the pieces beside one another where they come down: metres off the spot)
export const spread = (i, n) => { const a = i * 2.4 + 0.6; return n < 2 ? [0, 0] : [Math.sin(a) * TOSS.apart, Math.cos(a) * TOSS.apart]; };
