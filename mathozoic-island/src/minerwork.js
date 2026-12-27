// THE ROBOT MINER'S SUMS, no page and no three.js (tests/miner.test.mjs): where it stands at a place where ore is dug, when it has to step on, what it has dug. miner.js moves it.
//   s: isle.site(id): x, z the middle of the rock behind the spot that is being dug, y the seam's height there, heading the way the face looks, face(b, y) how far out of that middle the rock stands on bearing b
//   standAt(s) -> { x, z, turn }       its square's middle: its front to the rock, its own middle a little farther along the seam than the spot, so that the spot comes toward it
//   workIn(b, s)                       the spot in its square's own frame: metres to its right        late(b, s): it has to step on
//   spotAt(s, off, up) -> { x, y, z }  a place on the rock's face, `off` metres along it from the spot and `up` over the seam's middle; null: no rock there
//   tick(data, dt, { on, left }) -> how many pieces it has dug just now (data: { t, n } is the building's own, saved with it)
import { MINER as R } from './rules_miner.js?v=1';

const Q = Math.PI / 2, LEAD = R.moves / 2;
export function standAt(s) {
  const f = [Math.sin(s.heading), Math.cos(s.heading)], u = [f[1], -f[0]], o = s.face(s.heading, s.y) + R.reach, a = R.aside - LEAD; return { x: s.x + f[0] * o - u[0] * a, z: s.z + f[1] * o - u[1] * a, turn: s.heading / Q };
}
export const workIn = (b, s) => (s.x - b.x) * Math.cos(s.heading) - (s.z - b.z) * Math.sin(s.heading);
export const late = (b, s) => workIn(b, s) > R.aside + LEAD;
export function spotAt(s, off, up) {
  const y = s.y + up, o = s.face(s.heading, y); if (!o) return null; const b = s.heading + Math.atan2(off, o), d = s.face(b, y); return d ? { x: s.x + Math.sin(b) * d, y, z: s.z + Math.cos(b) * d } : null;
}
export function tick(data, dt, { on, left }) {
  if (!on || left <= 0 || (data.n || 0) >= R.bin) return 0; let k = 0; data.t = (data.t || 0) + dt; while (data.t >= R.secs) { data.t -= R.secs; if (k < left && (data.n || 0) + k < R.bin) k++; } data.n = (data.n || 0) + k; if (data.n >= R.bin) data.t = 0; return k;
}
// where the pieces lie in its box, the first ones first: { x, y, z, turn } from the box's middle on its floor. Three across, five deep, and a heap of the last ones on top
export const heap = (() => { const out = [], n = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v) - 0.5; }; for (const [k, [a, d]] of [[3, 5], [3, 5], [3, 5], [3, 4], [1, 3]].entries()) for (let j = 0; j < d; j++) for (let i = 0; i < a; i++) { const m = out.length; out.push({ x: (i - (a - 1) / 2) * 0.2 + n(m, 1) * 0.03, y: 0.09 + k * 0.145 + n(m, 2) * 0.03, z: (j - (d - 1) / 2) * 0.205 + n(m, 3) * 0.04, turn: [n(m, 4) * 6, n(m, 5) * 6, n(m, 6) * 6] }); } return out; })();
