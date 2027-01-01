// WHICH ONE THEY TAKE, AND WHERE THEY STAND TO WATCH: the choices of your partner's jobs (jobs.js), plain arithmetic with no page (tests/orders.test.mjs).
//   choose(things, { from, home, far, bad, animals, room, keep, base, ok })    the nearest that may be taken, or null: { id, x, z, r }. home: where the work is; far: metres from it at most; bad: ids given up; animals: none
//                                                                              within `room` of it; keep: so many of them, the nearest to `base`, are left alone; ok(t): anything else asked of it
//   watchSpots({ lab, out, gates, height, free, from, to })                    [[x, z, the way they face], ...] the best first: beside a gate that stands, inside; else the highest ground round the lab
//   loadOf(id, R), tripsFor(want, load)
import { count, room, add } from '../../labs/holo-ui/logic.js?v=9';
import { takeOut } from './stores.js?v=10';
import { apart } from '../../labs/dino/footprint.js?v=2';
const len = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export function choose(things, { from, home, far = 60, bad = new Set(), animals = [], room = 3.5, keep = 0, base = home, ok = () => true }) {
  const left = keep ? new Set([...things].sort((a, b) => len(a.x, a.z, ...base) - len(b.x, b.z, ...base)).slice(0, keep).map((t) => t.id)) : null;
  // (near them first, and of two as near the one nearer home: the way back is walked with a load)
  const L = things.filter((t) => !bad.has(t.id) && !left?.has(t.id) && len(t.x, t.z, ...home) <= far).map((t) => [len(t.x, t.z, ...from) + 0.35 * len(t.x, t.z, ...home), t]).sort((a, b) => a[0] - b[0]);
  for (const [, t] of L) if (!animals.some((a) => len(a.x, a.z, t.x, t.z) < room + (a.half || 0) + (a.wide || 0) / 2) && ok(t)) return t; return null;
}
export function watchSpots({ lab, out, gates = [], height, free, from = 14.5, to = 24 }) {
  const L = []; for (const g of gates) { const mx = (g.a[0] + g.b[0]) / 2, mz = (g.a[1] + g.b[1]) / 2, l = len(...g.a, ...g.b) || 1, ux = (g.b[0] - g.a[0]) / l, uz = (g.b[1] - g.a[1]) / l, s = (lab.x - mx) * -uz + (lab.z - mz) * ux >= 0 ? 1 : -1, nx = -uz * s, nz = ux * s; for (const k of [1, -1]) { const x = mx + nx * 1.5 + ux * k * (l / 2 + 0.7), z = mz + nz * 1.5 + uz * k * (l / 2 + 0.7); if (free(x, z)) { L.push([x, z, Math.atan2(-nx, -nz)]); break; } } }
  // (more than one gate: the one nearest the door's way)
  const door = [lab.x + out[0] * from, lab.z + out[1] * from]; L.sort((a, b) => len(a[0], a[1], ...door) - len(b[0], b[1], ...door));
  const H = []; for (let k = 0; k < 28; k++) for (const r of [from, (from + to) / 2, to]) { const a = k / 28 * 6.2832, x = lab.x + Math.sin(a) * r, z = lab.z + Math.cos(a) * r; if (free(x, z)) H.push([height(x, z) - 0.05 * len(x, z, ...door), x, z, a]); }
  H.sort((a, b) => b[0] - a[0]); return [...L, ...H.slice(0, 6).map(([, x, z, a]) => [x, z, a])];
}
export const tripsFor = (want, load) => Math.ceil(want / load);
// WHERE THE SHEET OF WHAT CAN BE ASKED STANDS (points of the screen, its middle): whoever you talk to is seen while you do. Beside them on the side away from the middle, or over their head, or under their chin; upright at the
// foot of the picture, their face over it. sx, sy: the top of their head; px: how many points a metre is where they stand; how: what it was till now (kept while there is room, so that it never jumps to and fro)
export function sheetAt({ W, T, w, h, sx, sy, px, seen = true, tall = false, low = false, how = '', open = false }) {
  // (by thumb: clear of the two round buttons at the right, which stand from 137 points over the foot of the picture down. On its side: at the edge across from your partner, not over them)
  if (tall) return { x: W / 2, y: T - h / 2 - 142, how: 'foot' }; if (low) { const s = how === 'left' ? 1 : how === 'right' ? -1 : seen && sx < W / 2 ? -1 : 1; return { x: s > 0 ? 12 + w / 2 : W - 88 - w / 2, y: Math.max(h / 2 + 8, Math.min(T - h / 2 - 8, T * 0.5)), how: s > 0 ? 'left' : 'right' }; } const half = W / 2, right = !seen || sx >= half, d = Math.abs(sx - half), far = half - w / 2 - 14, off = Math.min(far, Math.max(W * 0.11 + w / 2, seen ? d : 0)), side = d + 0.34 * px + w / 2, slack = (m) => (open && how === m ? 24 : 0);
  const can = seen ? { beside: side <= far + slack('beside') && side - w / 2 >= W * 0.11, above: sy - 14 - h >= 12 - slack('above'), below: true } : { away: true }, m = can[how] ? how : can.beside ? 'beside' : can.above ? 'above' : can.below ? 'below' : 'away';
  // (under the chin only while neither of the others will do)
  const to = m === 'below' && (can.beside || can.above) ? (can.beside ? 'beside' : 'above') : m, y = to === 'beside' ? sy + 0.35 * px : to === 'above' ? sy - 14 - h / 2 : to === 'below' ? sy + 0.42 * px + h / 2 : T * 0.34; return { x: half + (right ? 1 : -1) * (to === 'beside' ? side : off), y: Math.max(h / 2 + 12, Math.min(T - h / 2 - 90, y)), how: to };
}
// from one store into another: as much of it as is there and there is room for; what does not go in stays where it was. Gives how much went over
export function pour(from, to, id, n = Infinity) { const m = Math.min(n, count(from, id), room(to, id)); return m > 0 ? add(to, id, takeOut(from, id, m)) : 0; }
// is your partner not to be had just now? of: what the systems gave back (G.of). On the way home and back you go together; while you are down or asleep they are by you; hurt, they sit till you help them up
export const lentOut = (of) => !!(of.home?.room?.busy || of.home?.room?.inside || of.danger?.holds || of.danger?.mate?.down);
// are they hurt, and sitting till you come? Then the marker over them says that, whatever they had been asked
export const hurtOf = (of) => !!of.danger?.mate?.down;
// is something after you, or at the fence? (danger.js near; one that only looks up as you pass, or goes, does not count. Then nobody leads you anywhere, and no hint is said)
export const huntersAt = (of) => !!of.danger?.near;
// Leading you somewhere (orders.js): do you come along? A: { close, near, idle, t, most }, yours, left: metres you and they have to go still, apart: between you, both: you walk and so do they (you are on a way that leads round something),
// hands: yours are at something. -> 'there', 'over' (you do not come), 'waits', 'goes', or 'hands': you are at something longer, and they are with you as at any other time; when it is done they lead on
export function led(A, { yours, left, apart, both = false, hands = false }, dt, R) {
  A.t += dt; A.hands = hands ? (A.hands || 0) + dt : 0; if (yours < A.near - 0.4 || (apart < 8 && both)) { A.near = Math.min(A.near, yours); A.idle = 0; } else A.idle += hands ? dt * R.hands : dt;
  if (yours < A.close || (left < A.close && yours < A.close + 1.8)) return 'there'; if (A.idle > R.leads || A.t > A.most) return 'over'; if (A.hands > R.short) return 'hands';
  return hands || yours - left > 5 || apart > 8 || (A.idle > 2 && apart > 3.5) ? 'waits' : 'goes';          // (no further ahead of you than a few metres)
}
// do they stand where something is to rise: on the ground of a building that has all it needs, or on the line of the piece of fence you put up? (the distances at which stations.js and build.js walk them off it)
export function inTheWayOf([x, z], { piece = null, rising = [], ground = 0.62, line = 0.6 } = {}) {
  if (piece?.a) { const [ax, az] = piece.a, dx = piece.b[0] - ax, dz = piece.b[1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * u, z - az - dz * u) < line) return true; } return rising.some((b) => apart(b, x, z) < ground);
}
// is a tap at (x, y), points of the screen W by H, on somebody? feet, head: where those are in the picture, -1 to 1 (three's), z under 1 before you; a thumb is wide: never less than 24 points to each side
export function onBody(x, y, feet, head, { W, H }) { if (!(feet.z < 1 && head.z < 1)) return false; const X = (q) => (q.x + 1) / 2 * W, Y = (q) => (1 - q.y) / 2 * H, tall = Y(feet) - Y(head), half = Math.max(24, tall * 0.2), k = Math.max(0, Math.min(1, (y - Y(head)) / Math.max(1, tall))); return y > Y(head) - 10 && y < Y(feet) + 6 && Math.abs(x - (X(head) + (X(feet) - X(head)) * k)) < half; }
