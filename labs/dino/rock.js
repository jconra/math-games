// THE ISLAND'S BOULDERS, the sums (Mathozoic Island, slice 2): their shapes, how each of the land file's sits in its ground, what a walker meets of it,
// and how one breaks: into which pieces, and how those fall. Plain arithmetic: no page and no three.js (tests/boulders.test.mjs). boulders.js draws them.
//   shapes()               the SHAPES stones they are all copies of (even numbers slabs of level beds, odd ones weathered lumps: as the Erosion Lab's
//                          rockShapes, view.js, and as long: a stone's furthest corner is 1 from its middle), each in LEVELS finenesses, every one
//                          holding all the corners of the coarser: { pos, nor, idx, cpos, cnor }, where cpos and cnor are what the coarser one shows at
//                          that corner, so a stone can slide from one to the other with nothing jumping
//   stonesOf(L, out)       the land file's boulders that stand where they can be seen: [{ n (its number in the land file), ... }] (below)
//   footOf(stone, L)       what a walker meets: { x, z, r, heading, half, height, top, low }
//   breakUp(mesh, o)       a stone's mesh cut into pieces;   Tumble  how they fall and come to rest
import { CLEAR_PLANT } from '../ecosystem-rt/physics.js?v=36';
import { drain } from './steps.js?v=2';
export const SHAPES = 8, LEVELS = 4, SPAN = 0.42;          // (SPAN: half a boulder's width as the animals' land takes it, a share of its size: labs/ecosystem-rt)
const fract = (v) => v - Math.floor(v), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lucky = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const hash3 = (i, j, k, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483629) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
// (a smooth noise in space, -1 .. 1)
export function noise3(x, y, z, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), q = (t) => t * t * (3 - 2 * t), u = q(x - i), v = q(y - j), w = q(z - k), row = (b, c) => mix(hash3(i, j + b, k + c, s), hash3(i + 1, j + b, k + c, s), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
// ---- the shapes ----
// (a ball of 20 faces, each cut in four again and again: every new corner is the middle of two old ones, which it remembers)
const BALL = (() => {
  const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit), from = v.map(() => null), out = [];
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let pass = 0; pass < LEVELS; pass++) {
    const mid = new Map(), m = (a, b) => { const k = a < b ? a * 8192 + b : b * 8192 + a; if (!mid.has(k)) { v.push(unit([v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]])); from.push([a, b]); mid.set(k, v.length - 1); } return mid.get(k); };
    f = f.flatMap(([a, b, c]) => { const ab = m(a, b), bc = m(b, c), ca = m(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]; }); out.push({ n: v.length, f });
  }
  return { v, from, levels: out };
})();
function surface(s) {
  const R = lucky(977 + s * 131), slab = s % 2 === 0, stretch = slab ? [1.15 + 0.25 * R(), 0.62 + 0.12 * R(), 0.88 + 0.25 * R()] : [1 + 0.15 * R(), 0.68 + 0.18 * R(), 0.86 + 0.18 * R()];
  let P = BALL.v.map((d) => d.map((x, i) => x * stretch[i])); const cut = (n, share) => { let far = 0; for (const p of P) far = Math.max(far, dot(p, n)); const d = far * share; P = P.map((p) => { const over = dot(p, n) - d; return over > 0 ? [p[0] - n[0] * over, p[1] - n[1] * over, p[2] - n[2] * over] : p; }); };
  const level = (a, tilt) => unit([Math.cos(a), tilt, Math.sin(a)]);
  if (slab) {
    // (a block out of a cliff's beds: a flat top and foot, four to six broken sides, and its corners knocked off)
    cut([0, 1, 0], 0.62 + 0.1 * R()); cut([0, -1, 0], 0.66); const k = 4 + Math.floor(R() * 3), a0 = R() * 6.283; for (let i = 0; i < k; i++) cut(level(a0 + (i + 0.6 * (R() - 0.5)) * 6.283 / k, 0.35 * (R() - 0.5)), 0.66 + 0.16 * R());
    for (let i = 0; i < 5; i++) cut(level(R() * 6.283, i < 4 ? 0.5 + 0.9 * R() : -0.6), 0.86 + 0.08 * R());
  } else for (let i = 0; i < 11; i++) { const y = 1.7 * R() - 0.75; cut(level(i * 2.4 + 0.8 * R(), y), 0.76 + 0.16 * R()); }
  // (worn: broad hollows, small ones, and on a block the softer beds eaten back a little all round)
  P = P.map((p, i) => { const d = unit(p), a = slab ? 0.03 : 0.045, w = 1 + a * noise3(p[0] * 2.3, p[1] * 2.3, p[2] * 2.3, s) + 0.02 * noise3(p[0] * 5.1, p[1] * 5.1, p[2] * 5.1, s + 40) + 0.011 * noise3(p[0] * 11, p[1] * 11, p[2] * 11, s + 80), bed = slab ? 0.045 * ease(0.1, 0.5, noise3(0.4, p[1] * 5.5 + 0.35 * noise3(p[0], 0, p[2], s + 7), 0.7, s + 20)) * (1 - d[1] * d[1]) : 0; return [p[0] * w * (1 - bed), p[1] * w, p[2] * w * (1 - bed)]; });
  let far = 0; for (const p of P) far = Math.max(far, Math.hypot(...p)); return P.map((p) => p.map((x) => x / far));
}
const made = [];
export const shapes = () => { for (let s = made.length; s < SHAPES; s++) made.push(shape(s)); return made; };
export function* shapeSteps() { while (made.length < SHAPES) { made.push(shape(made.length)); yield; } }          // (one at a time: steps.js)
function shape(s) {
  const P = surface(s), levels = []; let was = null;
  for (const { n, f } of BALL.levels) {
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cpos = new Float32Array(n * 3), cnor = new Float32Array(n * 3), idx = new Uint16Array(f.length * 3); for (let i = 0; i < n; i++) pos.set(P[i], i * 3);
    f.forEach(([a, b, c], t) => { idx.set([a, b, c], t * 3); const u = [0, 1, 2].map((k) => P[b][k] - P[a][k]), w = [0, 1, 2].map((k) => P[c][k] - P[a][k]), q = cross(u, w); for (const i of [a, b, c]) for (let k = 0; k < 3; k++) nor[i * 3 + k] += q[k]; });
    for (let i = 0; i < n; i++) nor.set(unit([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]), i * 3);
    // (what the coarser one shows here: its own corner, or the middle of the two this one lies between; the coarsest is its own)
    const old = was ? was.n : n, M = was || { pos, nor }; for (let i = 0; i < n; i++) { const [a, b] = i < old ? [i, i] : BALL.from[i]; for (const [to, src] of [[cpos, M.pos], [cnor, M.nor]]) { const q = [0, 1, 2].map((k) => (src[a * 3 + k] + src[b * 3 + k]) / 2); to.set(to === cnor ? unit(q) : q, i * 3); } }
    levels.push(was = { n, pos, nor, cpos, cnor, idx });
  }
  let lo = 9, hi = -9; for (const p of P) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); } return { slab: s % 2 === 0, levels, lo, hi };
}
// ---- where each sits ----
// A STONE: n its number in the land file; shape; size (metres, the land file's); M its place, turn and scale (16 numbers, by columns, as three.js's);
// seed 0..1; ground: [the ground's height at its middle, how fast it rises along x, along z]; top: the height of its top in the world;
// deep: how far down it goes till nothing of it shows. It leans with the ground, is near a third buried, and lower where its foot would show
export const BURIED = 0.3;
export function stoneAt(L, n) {
  const B = L.boulders, o = n * 5, x = B[o], z = B[o + 1], size = B[o + 3], seed = fract(Math.abs(B[o + 4]) * 1.0001), shape = Math.floor(fract(seed * 7.77 + 0.13) * SHAPES), S = shapes()[shape], r = size * SPAN, h = (a, b) => L.heightAt(a, b);
  const y0 = h(x, z), gx = clamp((h(x + r, z) - h(x - r, z)) / (2 * r), -1.2, 1.2), gz = clamp((h(x, z + r) - h(x, z - r)) / (2 * r), -1.2, 1.2), lean = 0.7, yaw = seed * 6.283, t = (fract(seed * 23.1) - 0.5) * (S.slab ? 0.3 : 0.7), t2 = (fract(seed * 51.7) - 0.5) * (S.slab ? 0.2 : 0.5);
  const up = unit([-gx * lean + t, 1, -gz * lean + t2]), side = unit(cross(up, [Math.sin(yaw), 0, Math.cos(yaw)])), fore = cross(side, up), k = [0.37, 0.53, 0.71].map((q) => size * 0.5 * (0.88 + 0.24 * fract(seed * 97 * q)));
  const M = new Float32Array([side[0] * k[0], side[1] * k[0], side[2] * k[0], 0, up[0] * k[1], up[1] * k[1], up[2] * k[1], 0, fore[0] * k[2], fore[1] * k[2], fore[2] * k[2], 0, 0, 0, 0, 1]);
  // (its middle so much above the ground that BURIED of its height is under; then down till its undercut foot is in the ground all round)
  const P = S.levels[1].pos, N = S.levels[1].nor, V = P.length / 3; let cy = (0.5 - BURIED) * (S.hi - S.lo) * k[1] - (S.hi + S.lo) / 2 * k[1], show = 0, top = -1e9, low = 1e9;
  const at = (i, c) => M[c] * P[i * 3] + M[4 + c] * P[i * 3 + 1] + M[8 + c] * P[i * 3 + 2];
  for (let i = 0; i < V; i++) { const wx = at(i, 0), wy = at(i, 1), wz = at(i, 2), g = h(x + wx, z + wz) - y0; top = Math.max(top, wy); if (N[i * 3 + 1] < -0.15) show = Math.max(show, wy + cy - g); low = Math.min(low, g); }
  cy -= clamp(show - 0.05 * size, 0, 0.22 * (S.hi - S.lo) * k[1]); M[12] = x; M[13] = y0 + cy; M[14] = z; return { n, shape, size, M, seed, x, z, ground: [y0, gx, gz], top: y0 + cy + top, deep: Math.max(0.1, cy + top - low) + 0.1 };
}
// (which are drawn: not one in a clearing, not one the sea lies deep over. gone: those split already)
const UNDER = 2.5;
export function* stoneSteps(L) {
  const B = L.boulders || [], C = L.clearing || null, out = [];
  for (let n = 0; n < B.length / 5; n++) { if (n % 200 === 199) yield; const o = n * 5; if (C && Math.hypot(B[o] - C.x, B[o + 1] - C.z) < C.r + CLEAR_PLANT + B[o + 3] * SPAN) continue; if (L.heightAt(B[o], B[o + 1]) + B[o + 3] * 0.45 < L.sea - UNDER) continue; const s = stoneAt(L, n); if (s.top > L.sea - UNDER && s.deep > 0.15) out.push(s); }
  return out;
}
// IS THERE A STONE HERE: does (x, z) lie inside a boulder's round? So nothing is planted in one (jungle.js)
const ROUNDS = new WeakMap(), SQ = 24;
export function inStone(L, x, z) {
  let M = ROUNDS.get(L.boulders || L); if (!M) { M = new Map(); const B = L.boulders || []; for (let o = 0; o < B.length; o += 5) { const r = B[o + 3] * SPAN * 0.92 + 0.15; for (let b = Math.floor((B[o + 1] - r) / SQ); b <= Math.floor((B[o + 1] + r) / SQ); b++) for (let a = Math.floor((B[o] - r) / SQ); a <= Math.floor((B[o] + r) / SQ); a++) { const k = b * 4096 + a; if (!M.has(k)) M.set(k, []); M.get(k).push([B[o], B[o + 1], r]); } }
    for (const [x, z, r] of L.bare || []) for (let b = Math.floor((z - r) / SQ); b <= Math.floor((z + r) / SQ); b++) for (let a = Math.floor((x - r) / SQ); a <= Math.floor((x + r) / SQ); a++) { const k = b * 4096 + a; if (!M.has(k)) M.set(k, []); M.get(k).push([x, z, r]); }          // (nor before the face of a place where ore is dug: ore.js)
    ROUNDS.set(L.boulders || L, M); }
  const l = M.get(Math.floor(z / SQ) * 4096 + Math.floor(x / SQ)); if (l) for (const [a, b, r] of l) if ((x - a) ** 2 + (z - b) ** 2 < r * r) return true; return false;
}
// WHAT A WALKER MEETS: the stone between his knees and his head, as a capsule on the ground along its longer side. One lower than STEP is `low`: he is let round
// it (walk.js), it never stops him dead
export const STEP = 0.45;
export function footOf(s, L) {
  if (s.foot) return s.foot; const P = shapes()[s.shape].levels[1].pos, M = s.M, X = [], g0 = L.heightAt(s.x, s.z);
  for (let i = 0; i < P.length; i += 3) { const x = M[0] * P[i] + M[4] * P[i + 1] + M[8] * P[i + 2], y = M[1] * P[i] + M[5] * P[i + 1] + M[9] * P[i + 2] + M[13], z = M[2] * P[i] + M[6] * P[i + 1] + M[10] * P[i + 2], g = s.ground[0] + s.ground[1] * x + s.ground[2] * z; if (y > g - 0.1 && y < g + 2) X.push(x, z); }
  if (X.length < 6) return (s.foot = { x: s.x, z: s.z, r: s.size * 0.2, heading: 0, half: 0, height: Math.max(0, s.top - g0), top: s.top, low: true });
  let mx = 0, mz = 0, a = 0, b = 0, c = 0; for (let i = 0; i < X.length; i += 2) { mx += X[i]; mz += X[i + 1]; } mx /= X.length / 2; mz /= X.length / 2; for (let i = 0; i < X.length; i += 2) { const u = X[i] - mx, v = X[i + 1] - mz; a += u * u; b += u * v; c += v * v; }
  const t = 0.5 * Math.atan2(2 * b, a - c), ux = Math.cos(t), uz = Math.sin(t); let l0 = 1e9, l1 = -1e9, w0 = 1e9, w1 = -1e9; for (let i = 0; i < X.length; i += 2) { const l = X[i] * ux + X[i + 1] * uz, w = -X[i] * uz + X[i + 1] * ux; l0 = Math.min(l0, l); l1 = Math.max(l1, l); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  const l = (l0 + l1) / 2, w = (w0 + w1) / 2, r = Math.max(0.05, (w1 - w0) / 2 * 0.96), half = Math.max(0, (l1 - l0) / 2 * 0.96 - r); return (s.foot = { x: s.x + ux * l - uz * w, z: s.z + uz * l + ux * w, r, heading: Math.atan2(ux, uz), half, height: s.top - g0, top: s.top, low: s.top - g0 < STEP });
}
// ITS OUTLINE AT A HEIGHT (the water's, water.js): how far it reaches from (x, z) in each of `ways` directions, the first along x and round towards z; null where it does not stand in that height
export function rimOf(s, x, z, y, ways = 16) {
  const G = shapes()[s.shape].levels[1], P = G.pos, M = s.M, D = new Float32Array(ways), V = [], n = P.length / 3; for (let i = 0; i < n; i++) { const a = P[i * 3], b = P[i * 3 + 1], c = P[i * 3 + 2]; V.push([M[0] * a + M[4] * b + M[8] * c + M[12] - x, M[1] * a + M[5] * b + M[9] * c + M[13] - y, M[2] * a + M[6] * b + M[10] * c + M[14] - z]); }
  let got = 0; const I = G.idx, T = I ? I.length : n; for (let t = 0; t < T; t += 3) {
    const C = [0, 1, 2].map((q) => V[I ? I[t + q] : t + q]), E = []; for (let q = 0; q < 3; q++) { const a = C[q], b = C[(q + 1) % 3]; if (a[1] > 0 !== b[1] > 0) { const k = a[1] / (a[1] - b[1]); E.push([a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k]); } } if (E.length < 2) continue;
    const [a, b] = E, ex = b[0] - a[0], ez = b[1] - a[1]; for (let w = 0; w < ways; w++) { const c = Math.cos(w * 2 * Math.PI / ways), d = Math.sin(w * 2 * Math.PI / ways), m = c * ez - d * ex; if (Math.abs(m) < 1e-9) continue; const l = (a[0] * ez - a[1] * ex) / m, k = Math.abs(ex) > Math.abs(ez) ? (c * l - a[0]) / ex : (d * l - a[1]) / ez; if (l > 0 && k >= -1e-3 && k <= 1.001) { if (!D[w]) got++; D[w] = Math.max(D[w], l); } }
  }
  if (got < ways * 0.75) return null; for (let w = 0; w < ways; w++) if (!D[w]) D[w] = Math.max(D[(w + 1) % ways], D[(w + ways - 1) % ways], 0.1); return D;
}
// ---- one breaks ----
// A MESH here: { p: [x, y, z ...], n: [...], cut: [...] }, three corners a triangle, `cut` 1 on a fresh broken face.
// (what lies on the near side of a plane, n . p <= d, left open where it is cut)
function slice(m, n, d) {
  const P = m.p, N = m.n, T = P.length / 3, H = new Float32Array(T); let past = 0; for (let i = 0; i < T; i++) if ((H[i] = P[i * 3] * n[0] + P[i * 3 + 1] * n[1] + P[i * 3 + 2] * n[2] - d) > 0) past++;
  if (!past) return m; const p = [], nr = [], put = (q) => { p.push(q[0], q[1], q[2]); nr.push(q[3], q[4], q[5]); };
  for (let t = 0; t < T; t += 3) {
    const h0 = H[t] <= 0, h1 = H[t + 1] <= 0, h2 = H[t + 2] <= 0; if (!h0 && !h1 && !h2) continue;
    if (h0 && h1 && h2) { for (let i = t * 3; i < t * 3 + 9; i++) { p.push(P[i]); nr.push(N[i]); } continue; }
    const V = [t, t + 1, t + 2].map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]), poly = [];
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, a = H[t + i], b = H[t + j]; if (a <= 0) poly.push(V[i]); if ((a <= 0) !== (b <= 0)) { const k = a / (a - b); poly.push(V[i].map((v, c) => v + (V[j][c] - v) * k)); } }
    for (let i = 2; i < poly.length; i++) { put(poly[0]); put(poly[i - 1]); put(poly[i]); }
  }
  return { p, n: nr };
}
// (the outline a plane cuts through a whole stone, its corners in order round its middle)
function section(m, n, d) {
  const P = m.p, rim = []; for (let t = 0; t < P.length; t += 9) { const h = [0, 3, 6].map((o) => P[t + o] * n[0] + P[t + o + 1] * n[1] + P[t + o + 2] * n[2] - d); if ((h[0] <= 0) === (h[1] <= 0) && (h[1] <= 0) === (h[2] <= 0)) continue; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (h[i] <= 0 && h[j] > 0) { const k = h[i] / (h[i] - h[j]), a = t + i * 3, b = t + j * 3; rim.push([P[a] + (P[b] - P[a]) * k, P[a + 1] + (P[b + 1] - P[a + 1]) * k, P[a + 2] + (P[b + 2] - P[a + 2]) * k]); } } }
  if (rim.length < 3) return []; const c = [0, 1, 2].map((i) => rim.reduce((s, q) => s + q[i], 0) / rim.length), u = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), v = cross(n, u);
  return rim.map((q) => { const e = [q[0] - c[0], q[1] - c[1], q[2] - c[2]]; return [Math.atan2(dot(e, v), dot(e, u)), q]; }).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
}
const within = (poly, n, d) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], h = dot(a, n) - d, k = dot(b, n) - d; if (h <= 0) out.push(a); if ((h <= 0) !== (k <= 0)) { const t = h / (h - k); out.push(a.map((x, j) => x + (b[j] - x) * t)); } } return out; };
// (a broken face over an outline: its rim true, so it meets the stone's skin and the faces beside it, and rough inside)
function face(put, poly, n, seed) {
  const ring = poly.filter((q, i) => { const o = poly[(i + 1) % poly.length]; return Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) > 1e-4; }), K = ring.length; if (K < 3) return;
  const c = [0, 1, 2].map((i) => ring.reduce((s, q) => s + q[i], 0) / K); let size = 0; for (const q of ring) size = Math.max(size, Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]));
  const M = Math.max(3, Math.ceil(K / 3)), dent = (e, k) => { const a = 0.16 * size * k * (noise3(e[0] * 2.6 / size + seed, e[1] * 2.6 / size, e[2] * 2.6 / size, seed) - 0.3); return e.map((x, i) => x + n[i] * a); }, row = Array.from({ length: M }, (_, i) => { const q = ring[Math.floor(i * K / M)]; return dent(c.map((x, j) => x + (q[j] - x) * (0.5 + 0.16 * noise3(i * 1.7, seed, 0.3, 5))), 1); }), mid = dent(c, 0.8);
  const tri = (A, B, C) => { let q = cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]); if (q[0] * q[0] + q[1] * q[1] + q[2] * q[2] < 1e-14) return; q = unit(q); if (dot(q, n) < 0) { q = q.map((x) => -x); [B, C] = [C, B]; } put(A, q); put(B, q); put(C, q); }, own = (i) => Math.floor((i % K) * M / K) % M;
  for (let i = 0; i < K; i++) { const j = (i + 1) % K, a = own(i), b = own(j); tri(ring[i], ring[j], row[a]); if (a !== b) tri(ring[j], row[b], row[a]); } for (let i = 0; i < M; i++) tri(row[i], row[(i + 1) % M], mid);
}
// breakUp(mesh, { pieces, seed, foot }): the part of a stone above its ground (foot: { n, d }, a plane a little under the ground: what lies past it is left
// out) in about so many pieces, each the part of it nearest to one of as many points strewn through it, their middles moved to nought:
// [{ mesh, at: its middle, r: how far its furthest corner is, vol }]
// (breakSteps: the same a little at a time, steps.js)
export const breakUp = (m, o) => drain(breakSteps(m, o));
export function* breakSteps(m, { pieces = 6, seed = 1, foot = null } = {}) {
  const R = lucky(seed * 7919 + 13), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.p.length; i += 3) { if (foot && m.p[i] * foot.n[0] + m.p[i + 1] * foot.n[1] + m.p[i + 2] * foot.n[2] > foot.d) continue; for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], m.p[i + c]); hi[c] = Math.max(hi[c], m.p[i + c]); } }
  // (the points: well inside it and well apart, the best of many throws)
  const inside = (q) => { let far = 0; for (let i = 0; i < 3; i++) far += ((q[i] - (lo[i] + hi[i]) / 2) / ((hi[i] - lo[i]) / 2)) ** 2; return far < 0.75; }, pts = [];
  for (let k = 0; k < pieces; k++) { let best = null, far = -1; for (let t = 0; t < 30; t++) { const q = [0, 1, 2].map((i) => mix(lo[i], hi[i], R())); if (!inside(q)) continue; let d = pts.length ? 1e9 : 1; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.3, p[2] - q[2])); d *= 0.7 + 0.3 * R(); if (d > far) { far = d; best = q; } } if (best) pts.push(best); }
  const N = pts.length, planes = new Map(), out = [], bottom = foot && { n: foot.n, d: foot.d, ring: section(m, foot.n, foot.d), id: 999 };
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) { if (b % 3 === 0) yield; const n = unit([0, 1, 2].map((i) => pts[b][i] - pts[a][i])), d = dot(n, [0, 1, 2].map((i) => (pts[a][i] + pts[b][i]) / 2)); planes.set(a * N + b, { n, d, ring: section(m, n, d), id: a * N + b }); }
  for (let a = 0; a < N; a++) {
    yield; const mine = bottom ? [bottom] : []; for (let b = 0; b < N; b++) if (b !== a) { const q = planes.get(Math.min(a, b) * N + Math.max(a, b)); mine.push(a < b ? q : { ...q, n: q.n.map((x) => -x), d: -q.d }); }
    let q = m; for (const w of mine) { q = slice(q, w.n, w.d); if (!q.p.length) break; } const P = Array.from(q.p), S = Array.from(q.n), skin = P.length / 3;
    for (const w of mine) { let poly = w.ring; for (const o of mine) if (o !== w && poly.length) poly = within(poly, o.n, o.d); if (poly.length > 2) face((v, n) => { P.push(v[0], v[1], v[2]); S.push(n[0], n[1], n[2]); }, poly, w.n, w.id); }
    // (its middle and how much of it there is, by the corners it is made of)
    let vol = 0; const c = [0, 0, 0]; for (let t = 0; t < P.length; t += 9) { const w = (P[t] * (P[t + 4] * P[t + 8] - P[t + 5] * P[t + 7]) + P[t + 1] * (P[t + 5] * P[t + 6] - P[t + 3] * P[t + 8]) + P[t + 2] * (P[t + 3] * P[t + 7] - P[t + 4] * P[t + 6])) / 6; vol += w; for (let i = 0; i < 3; i++) c[i] += w * (P[t + i] + P[t + 3 + i] + P[t + 6 + i]) / 4; }
    if (!(vol > 1e-5) || P.length < 36) continue; for (let i = 0; i < 3; i++) c[i] /= vol; let r = 0; const p = new Float32Array(P.length), cut = new Float32Array(P.length / 3).fill(1, skin); for (let i = 0; i < P.length; i++) p[i] = P[i] - c[i % 3]; for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i], p[i + 1], p[i + 2])); out.push({ mesh: { p, n: Float32Array.from(S), cut }, at: c, r, vol });
  }
  return out;
}
// HOW THE PIECES FALL. Each is a solid body bounded by the planes that just touch it in DIRS directions, and by CORNERS of its corners: a corner of one in the ground or
// inside another pushes back, with friction. In steps of 1/120 s whatever the frames are, so it always ends the same way.
//   T = new Tumble(pieces, { ground(x, z), size, seed });  T.step(dt);  T.state 'falling' | 'down';  T.pieces[i]: { at, q (a turn, x y z w), r, vol }
const DIRS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]].flatMap((d) => { const u = unit(d); return [u, u.map((v) => -v)]; });
const turn = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const DT = 1 / 120, GRAVITY = 9.8, SLOP = 0.012, LONGEST = 7;
export class Tumble {
  constructor(pieces, { ground, size = 2, seed = 1, base = null } = {}) {
    const R = lucky(seed * 104729 + 7), c = [0, 0, 0]; let all = 0; for (const p of pieces) { all += p.vol; for (let i = 0; i < 3; i++) c[i] += p.at[i] * p.vol; } for (let i = 0; i < 3; i++) c[i] /= all; if (base) { c[0] = base[0]; c[2] = base[2]; }
    this.ground = ground; this.size = size; this.t = 0; this.left = 0; this.state = 'falling'; this.still = 0;
    this.pieces = pieces.map((p) => {
      // (thrown a little outward, the upper ones more, and turning over outward as they go)
      const out = [p.at[0] - c[0], 0, p.at[2] - c[2]], l = Math.hypot(out[0], out[2]) || 1, high = clamp((p.at[1] - c[1]) / (size * 0.3), -0.5, 1.2), v = Math.sqrt(Math.min(8, size)) * (1.3 + 0.35 * high + 0.45 * R()) * Math.min(1, l / (size * 0.08)), ux = out[0] / l, uz = out[2] / l, w = (0.75 + 0.5 * R()) * v / Math.max(0.2, p.r);
      const P = p.mesh.p, planes = DIRS.map((d) => { let h = -1e9; for (let i = 0; i < P.length; i += 3) h = Math.max(h, P[i] * d[0] + P[i + 1] * d[1] + P[i + 2] * d[2]); return h; }), corners = new Map(); for (const d of DIRS) { let h = -1e9, o = 0; for (let i = 0; i < P.length; i += 3) { const e = P[i] * d[0] + P[i + 1] * d[1] + P[i + 2] * d[2]; if (e > h) { h = e; o = i; } } corners.set(o, [P[o], P[o + 1], P[o + 2]]); }
      const b = { at: [...p.at], q: [0, 0, 0, 1], v: [ux * v, 0.3 * v * Math.max(0.2, high), uz * v], w: [uz * w, 0.4 * (R() - 0.5) * w, -ux * w], r: p.r, vol: p.vol, m: p.vol, planes, corners: [...corners.values()], inv: 0, was: null, slack: 0 };
      b.inv = 1 / (b.m * 0.32 * p.r * p.r); for (const q of b.corners) b.slack = Math.max(b.slack, ground(b.at[0] + q[0], b.at[2] + q[2]) - (b.at[1] + q[1])); return b;          // (slack: how deep in the ground it starts; it is let up out of it as it goes)
    });
  }
  step(dt) { if (this.state === 'down') return; this.left += Math.min(dt, 0.1); while (this.left >= DT && this.state !== 'down') { this.left -= DT; this.tick(); } }
  tick() {
    const B = this.pieces; this.t += DT; const tired = ease(2.2, LONGEST, this.t), rub = 0.35 + 0.4 * ease(0.2, 0.9, this.t), hits = [];
    for (const b of B) {
      b.v[1] -= GRAVITY * DT; const k = 1 - (0.15 + 5 * tired) * DT, kw = 1 - (0.9 + 6 * tired) * DT; for (let i = 0; i < 3; i++) { b.v[i] *= i === 1 ? 1 : k; b.w[i] *= kw; b.at[i] += b.v[i] * DT; }
      const [x, y, z, w] = b.q, [a, e, c] = b.w, h = DT / 2, q = [x + h * (a * w + e * z - c * y), y + h * (e * w + c * x - a * z), z + h * (c * w + a * y - e * x), w - h * (a * x + e * y + c * z)], l = Math.hypot(...q); b.q = q.map((v) => v / l); b.world = b.corners.map((p) => turn(b.q, p)); b.slack *= 1 - 1.6 * DT;
    }
    // (what touches: corners in the ground, and corners in another piece)
    for (const b of B) for (const p of b.world) { const x = b.at[0] + p[0], z = b.at[2] + p[2], g = this.ground(x, z) - b.slack, in1 = g - (b.at[1] + p[1]); if (in1 > 0) { const e = 0.15, n = unit([this.ground(x - e, z) - this.ground(x + e, z), 2 * e, this.ground(x, z - e) - this.ground(x, z + e)]); hits.push([b, null, p, null, n, in1 * n[1], 0]); } }
    for (let i = 0; i < B.length; i++) for (let j = 0; j < B.length; j++) {
      if (i === j) continue; const a = B[i], b = B[j], d = [a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]]; if (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] > (a.r + b.r) ** 2) continue; const back = [-b.q[0], -b.q[1], -b.q[2], b.q[3]];
      for (const p of a.world) { const e = [d[0] + p[0], d[1] + p[1], d[2] + p[2]], o = turn(back, e); let least = 1e9, at = 0; for (let k = 0; k < DIRS.length; k++) { const g = b.planes[k] - (o[0] * DIRS[k][0] + o[1] * DIRS[k][1] + o[2] * DIRS[k][2]); if (g < least) { least = g; at = k; if (g <= SLOP) break; } } if (least > SLOP) hits.push([a, b, p, e, turn(b.q, DIRS[at]), least - SLOP, 0]); }
    }
    for (let pass = 0; pass < 6; pass++) for (const H of hits) {
      const [a, b, p, e, n, in1] = H, ca = cross(a.w, p), va = [a.v[0] + ca[0], a.v[1] + ca[1], a.v[2] + ca[2]]; if (b) { const cb = cross(b.w, e); for (let i = 0; i < 3; i++) va[i] -= b.v[i] + cb[i]; }
      const vn = dot(va, n), rn = cross(p, n), kn = 1 / a.m + a.inv * dot(rn, rn) + (b ? 1 / b.m + b.inv * dot(cross(e, n), cross(e, n)) : 0), push = Math.min(1.2, in1 * (b ? 6 : 10)), j = Math.max(-H[6], (push - vn - (vn < -1.2 && !pass ? 0.12 * vn : 0)) / kn); H[6] += j;
      const kick = (J) => { const ra = cross(p, J); for (let i = 0; i < 3; i++) { a.v[i] += J[i] / a.m; a.w[i] += ra[i] * a.inv; } if (b) { const rb = cross(e, J); for (let i = 0; i < 3; i++) { b.v[i] -= J[i] / b.m; b.w[i] -= rb[i] * b.inv; } } }; if (j) kick(n.map((x) => x * j));
      const s = va.map((x, i) => x - n[i] * vn), sl = Math.hypot(...s); if (sl > 1e-4) { const f = s.map((x) => x / sl), rf = cross(p, f), kf = 1 / a.m + a.inv * dot(rf, rf) + (b ? 1 / b.m + b.inv * dot(cross(e, f), cross(e, f)) : 0), jf = Math.min(sl / kf, rub * H[6]) / 2; kick(f.map((x) => -x * jf)); }
    }
    let fast = 0; for (const b of B) fast = Math.max(fast, Math.hypot(...b.v), Math.hypot(...b.w) * b.r * 0.6); this.still = fast < 0.12 ? this.still + DT : 0; if (this.still > 0.25 || this.t > LONGEST) { this.state = 'down'; for (const b of B) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; } }
  }
  end() { while (this.state !== 'down') this.tick(); }
}
