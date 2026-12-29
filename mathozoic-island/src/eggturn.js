// WHOSE TURN IT IS, of the works about eggs: an egg that hatches, one that waits because you went away, a work of your own at a nest or an incubator, an egg in your arms. Plain, no page (tests/eggturn.test.mjs).
//   leads({ on, waits, job, arms })          the hatching leads you this frame. One that waits does not, while you are at something else or your arms are full: it goes on when you come back with both hands free
//   watched({ on, waits, job })              what your partner goes to and looks at: 'job', 'hatch', or null: they come along with you
//   begins({ on, job, arms, open, busy, may, far, speed })     an egg that is ready begins as you stand at it: not under a rider, nor beside an open page, a question, or any work you are at (gather.js busy)
//   takes({ egg, hatching })                 an incubator has room: no egg in it, and none that is hatching there, though that one is written down as yours already
//   carriedOff({ on, waits, held, far })     somebody or something took you away from it: 'wait' (it is in its shell still), 'end' (it is out: it is set down, and comes to you), or null
//   tells({ told, on, here, due, may })      an egg whose time has come is told of once: 'seen' (it hatches here, before you), 'say' (it has been due for a moment, and nothing has begun), or null: not yet, or told already
//   behindYou(you, from, to)                your partner's way to a place on your other side as you stand at the incubator: round behind you, [x, z], never between you and it. you: { x, z, heading }
//   roundIt(b, from, to, free)               the way round an incubator to a place at it: where to walk to next, [x, z], or null: straight on, nothing of it is between. b: { x, z, turn (quarters) }; free(x, z): is there room for you
export const NEAR = 1.5, STILL = 0.9, AWAY = 6, SOON = 0.4;
export const tells = ({ told, on, here, due, may = true }) => (told ? null : on && here ? 'seen' : !on && due > SOON && may ? 'say' : null);
export const leads = ({ on, waits, job = null, arms = null }) => !!on && !(waits && (job || arms));
export const watched = ({ on, waits, job = null }) => (job ? 'job' : on && !waits ? 'hatch' : null);
export const begins = ({ on, job = null, arms = null, open = false, busy = false, may = true, far, speed }) => !on && !job && !arms && !open && !busy && !!may && far < NEAR && speed < STILL;
export const takes = ({ egg = null, hatching = false }) => !egg && !hatching;
export const carriedOff = ({ on, waits, held, far }) => (!on || waits || far < AWAY ? null : held ? 'end' : 'wait');
// (seen from above, in its own measure: a square with your own half width round it, and a place to turn at each of its corners; the shortest way over those there is room at)
const WIDE = 0.8, TURN = 0.96, flat = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
const cuts = (p, q) => { let a = 0, e = 1; for (const k of [0, 1]) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(p[k]) >= WIDE) return false; continue; } const u = (-WIDE - p[k]) / d, v = (WIDE - p[k]) / d; a = Math.max(a, Math.min(u, v)); e = Math.min(e, Math.max(u, v)); } return e - a > 1e-6; };
export function roundIt(b, from, to, free = () => true) {
  const h = (b.turn || 0) * Math.PI / 2, s = Math.sin(h), c = Math.cos(h), own = ([x, z]) => { const dx = x - b.x, dz = z - b.z; return [dx * c - dz * s, dx * s + dz * c]; }, out = ([r, f]) => [b.x + r * c + f * s, b.z - r * s + f * c];
  // (close against it: as if a hand's width off its nearest side)
  const off = (p) => { const k = Math.abs(p[0]) > Math.abs(p[1]) ? 0 : 1; if (Math.abs(p[k]) < WIDE + 0.01) p[k] = (Math.sign(p[k]) || 1) * (WIDE + 0.01); return p; }, P = off(own(from)), T = off(own(to)); if (!cuts(P, T)) return null;
  const L = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map((q) => [q[0] * TURN, q[1] * TURN]).filter((q) => free(...out(q))), far = L.map((q) => (cuts(q, T) ? Infinity : flat(q, T))); for (let i = 0; i < 3; i++) L.forEach((q, j) => L.forEach((w, k) => { if (j !== k && !cuts(q, w)) far[j] = Math.min(far[j], flat(q, w) + far[k]); }));
  let best = null, least = Infinity; L.forEach((q, j) => { if (cuts(P, q)) return; const l = flat(P, q) + far[j]; if (l < least - 1e-6) { least = l; best = q; } }); return best && out(best);
}
export function behindYou(you, from, to) {
  const s = Math.sin(you.heading), c = Math.cos(you.heading), own = ([x, z]) => [(x - you.x) * c - (z - you.z) * s, (x - you.x) * s + (z - you.z) * c], out = ([l, a]) => [you.x + l * c + a * s, you.z - l * s + a * c], [l, a] = own(from), T = own(to), to1 = Math.sign(T[0]) || 1;
  if (l * to1 > 0.5) return to; if (a > -0.6 && l * to1 < -0.15) return out([-to1 * Math.max(0.8, Math.abs(l)), -0.95]); return out([to1 * 0.85, -0.95]);
}
