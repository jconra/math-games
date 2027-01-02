// WHERE A WATER WHEEL CAN STAND: in running water, beside a bank, its legs on the river's own bed. Plain sums over the land's own rivers (labs/dino/land.js: which way a river runs and how much
// it falls is in the land); no page, no three.js (tests/power.test.mjs).
//   land: { L, over(x, z): the water's level or -1e9, ground(x, z), wet(x, z): how deep there, kind(x, z): 'river' | 'lake' | 'sea' | null, may(q): could a building stand there (stations.js can), or left out }
//   runs(land, x, z) -> { x, z, falls } the way it runs, one long, and metres it falls in one metre; null: it does not
//   sits(land, q) -> { ok, say, level, turn, off, falls }      q: { x, z, turn, w, d } (w along the stream). say: why not, in words; turn: the turn that goes with the stream, in quarter turns and anything between;
//                    off: how much further the wheel itself is turned to be right in it (radians, +-PI/4 at most), its +x downstream; level: the water's height at its middle
//   offers(land, x, z, r, { w, d }) -> the good places round there, nearest first
import { freshAttributes } from '../../labs/dino/waterland.js?v=5';
import { POWER } from './rules_power.js?v=2';
const Q = Math.PI / 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), P3 = new Float32Array(3);
export function runs(land, x, z) { P3[0] = x; P3[1] = 0; P3[2] = z; const f = freshAttributes(land.L, P3).flow, n = Math.hypot(f[0], f[1]); return n > 0.3 && f[2] > 1e-4 ? { x: f[0] / n, z: f[1] / n, falls: f[2] } : null; }
// (three.js's turn: +x goes to (cos, -sin); the wheel's own +x is downstream)
const headingFor = (f) => Math.atan2(-f.z, f.x), place = (q, h, a, b) => [q.x + a * Math.cos(h) + b * Math.sin(h), q.z - a * Math.sin(h) + b * Math.cos(h)];
export function sits(land, q) {
  const R = POWER.wheel, no = (say, o = {}) => ({ ok: false, say, ...o }), k = land.kind(q.x, q.z); if (!k) return no('Needs running water'); if (k !== 'river') return no('This water stands still'); const f = runs(land, q.x, q.z); if (!f || f.falls < R.least) return no('This water stands still');
  const h = headingFor(f), turn = ((h / Q) % 4 + 4) % 4, off = wrap(h - (q.turn || 0) * Q), level = land.over(q.x, q.z), at = { turn, off, level, falls: f.falls, h };
  if (f.falls * q.w > R.steep) return no('The water falls too fast here', at); let deep = 0, least = 9; for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) { const [x, z] = place(q, h, a * q.w / 2, b * q.d / 2), d = level - land.ground(x, z); deep = Math.max(deep, d); if (!b) least = Math.min(least, d); }
  if (deep > R.deepest) return no('Too deep for its legs', at); if (least < R.dips) return no('Not enough water here', at);
  let bank = false; for (const s of [-1, 1]) for (let b = q.d / 2; b <= q.d / 2 + R.bank && !bank; b += 0.25) { const [x, z] = place(q, h, 0, s * b); if (land.wet(x, z) < 0.05) bank = true; } if (!bank) return no('Too far from the bank', at);
  if (Math.abs(Math.sin(off)) > Math.sin(Q / 2) + 0.03) return no('Turn it the way the water runs', at); return { ok: true, say: null, ...at };
}
//   finds(...) the same, one try after another (yields a good place or null): for whoever cannot wait a tenth of a second for all of them (wheels.js)
export function offers(land, x, z, r, o) { return [...finds(land, x, z, r, o)].filter(Boolean); }
export function* finds(land, x, z, r, { w = 3, d = 2, most = 24 } = {}) {
  const c = land.L.cell, half = land.L.world / 2, out = [], i0 = Math.round((x + half) / c - 0.5), j0 = Math.round((z + half) / c - 0.5), m = Math.ceil(r / c);
  for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const a = i0 + i, b = j0 + j; if (a < 1 || b < 1 || a >= land.L.n - 1 || b >= land.L.n - 1 || land.L.kind[b * land.L.n + a] !== 5) continue; const X = (a + 0.5) * c - half, Z = (b + 0.5) * c - half, D = Math.hypot(X - x, Z - z); if (D <= r) out.push([D, X, Z]); }
  out.sort((p, q) => p[0] - q[0]); const got = []; for (const [D, X, Z] of out) { const f = runs(land, X, Z); if (!f) { yield null; continue; } let best = null; for (const s of [0, 1.2, -1.2, 2.2, -2.2, 3.2, -3.2]) { const q = { x: X - f.z * s, z: Z + f.x * s, turn: 0, w, d }, a = sits(land, q); if (a.turn == null) continue; q.turn = a.turn; if (got.some((g) => Math.hypot(g.x - q.x, g.z - q.z) < 5.5)) continue; const b = sits(land, q); if (b.ok && (!land.may || land.may(q))) { best = { x: q.x, z: q.z, turn: q.turn, falls: b.falls, level: b.level, far: D }; break; } } if (best) { got.push(best); yield best; if (got.length >= most) return; } else yield null; }
}
