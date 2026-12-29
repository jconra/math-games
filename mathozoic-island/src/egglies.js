// HOW AN EGG LIES IN THE INCUBATOR: on its side, touching the very lid of the maker's model, neither over it nor in it, however it is turned and while it rocks. Plain sums, no page (tests/egglies.test.mjs has the model itself).
//   bedOf(P, I)                    the lid's own height, from its triangles (P: nine numbers each, or with I its corners by number): { at(x, z) }, metres in the model's measure
//   placeOf(bed, kind)             where in the bowl its middle comes to rest: [x, z], the lowest place there is for it, whichever way it lies
//   lidSpot(x, z, r, wide)         -> [x, z]: where on the lid a piece of shell that reaches so far (r) comes to lie if it was on its way there: all of it on the lid, and beside the egg (so wide), not on it
//   layEgg(bed, kind, turn, tip)   -> { x, y, z, q: [x, y, z, w] }     turn: about straight up, 0: its long way ahead; tip: [over ahead, over to the side], radians
import { EGGS, girth } from '../../labs/dino/eggkinds.js?v=2';
import { INCUBATOR as R } from './rules_eggs.js?v=4';

const CELL = 0.004, BOX = [-0.46, 0.42, -0.38, 0.34], TOP = 0.56;          // (metres: how finely the lid is known, the part of it that is; higher than TOP are only the lamps)
export function bedOf(P, I = null, [x0, x1, z0, z1] = BOX) {
  const nx = Math.ceil((x1 - x0) / CELL) + 1, nz = Math.ceil((z1 - z0) / CELL) + 1, H = new Float32Array(nx * nz).fill(-9), n = I ? I.length : P.length / 3;
  for (let t = 0; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (I ? I[t + k] : t + k) * 3), ax = P[a], az = P[a + 2], bx = P[b], bz = P[b + 2], cx = P[c], cz = P[c + 2], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-12 || Math.max(P[a + 1], P[b + 1], P[c + 1]) > TOP) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / CELL)), k0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) / CELL)), k1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / CELL));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const x = x0 + i * CELL, z = z0 + k * CELL, u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const y = u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[c + 1], q = k * nx + i; if (y > H[q]) H[q] = y; }
  }
  return { at(x, z) { const u = (x - x0) / CELL, v = (z - z0) / CELL, i = Math.floor(u), k = Math.floor(v); if (i < 0 || k < 0 || i >= nx - 1 || k >= nz - 1) return -9; const a = u - i, b = v - k, q = k * nx + i, h = [H[q], H[q + 1], H[q + nx], H[q + nx + 1]]; if (Math.min(...h) < -1) return Math.max(...h); return (h[0] * (1 - a) + h[1] * a) * (1 - b) + (h[2] * (1 - a) + h[3] * a) * b; } };
}
// (places on its shell: close enough together that nothing of it can be deeper in the lid than a hair between two of them)
const shells = {}; export function shellOf(kind) { if (shells[kind]) return shells[kind]; const E = EGGS[kind], o = [], n = Math.max(30, Math.ceil(E.long * 190)), m = Math.max(36, Math.ceil(E.wide * 330)); for (let i = 0; i <= n; i++) { const t = 0.5 - 0.5 * Math.cos(i / n * Math.PI), r = girth(E.form, t) * E.wide / 2; for (let j = 0; j < m; j++) o.push(Math.cos(j / m * 2 * Math.PI) * r, (t - 0.5) * E.long, Math.sin(j / m * 2 * Math.PI) * r); } return (shells[kind] = o); }
const by = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], about = (k, a) => { const q = [0, 0, 0, Math.cos(a / 2)]; q[k] = Math.sin(a / 2); return q; };
// (its long way, the geometry's own up, laid down ahead; then turned; then tipped)
const way = (turn, [a, b]) => by(by(about(0, a), about(2, b)), by(about(1, turn), about(0, Math.PI / 2)));
function rest(bed, S, q, x, z) { const [a, b, c, w] = q, m = [1 - 2 * (b * b + c * c), 2 * (a * b - c * w), 2 * (a * c + b * w), 2 * (a * b + c * w), 1 - 2 * (a * a + c * c), 2 * (b * c - a * w), 2 * (a * c - b * w), 2 * (b * c + a * w), 1 - 2 * (a * a + b * b)]; let y = -9; for (let i = 0; i < S.length; i += 3) { const u = S[i], v = S[i + 1], n = S[i + 2], Y = m[3] * u + m[4] * v + m[5] * n; if (Y > 0.02) continue; const h = bed.at(x + m[0] * u + m[1] * v + m[2] * n, z + m[6] * u + m[7] * v + m[8] * n) - Y; if (h > y) y = h; } return y; }
const places = new WeakMap();
export function placeOf(bed, kind) {
  const K = places.get(bed) || {}; places.set(bed, K); if (K[kind]) return K[kind]; const S = shellOf(kind), ways = [0, 0.5, 1, 1.5, 2, 2.5].map((a) => way(a, [0, 0])), mean = (x, z) => ways.reduce((s, q) => s + rest(bed, S, q, x, z), 0); let best = [R.bowl[0], R.bowl[2]], low = mean(...best);
  for (const step of [0.016, 0.006, 0.002]) for (let go = true, n = 0; go && n < 12; n++) { go = false; const [x, z] = best; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = mean(x + a * step, z + b * step); if (y < low - 1e-6) { low = y; best = [x + a * step, z + b * step]; go = true; } } } return (K[kind] = best);
}
// (the lid from its left end to its right, from its back to its front, metres in the model's measure)
export const LID = [-0.42, 0.38, -0.27, 0.325];
export function lidSpot(x, z, r, wide = 0) {
  const [cx, , cz] = R.bowl, side = Math.sign(x - cx) || 1, inside = (v, a, b) => Math.max(a + r, Math.min(b - r, v)); x = inside(x, LID[0], LID[1]); z = inside(z, LID[2], LID[3]);
  const free = wide / 2 + r * 0.8, d = Math.hypot(x - cx, z - cz); if (d < free) x = inside(cx + side * Math.sqrt(Math.max(0, free * free - (z - cz) ** 2)), LID[0], LID[1]); return [x, z];
}
export function layEgg(bed, kind, turn = 0, tip = [0, 0], out = {}) { const [x, z] = placeOf(bed, kind), q = way(turn, tip); out.x = x; out.z = z; out.y = rest(bed, shellOf(kind), q, x, z); out.q = q; return out; }
