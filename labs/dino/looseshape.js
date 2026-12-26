// THE SHAPES OF WHAT LIES LOOSE (loose.js: stones, sticks and vines), and how each sits in its ground. Plain JavaScript, no page and no three.js
// (tests/loose.test.mjs); loosework.js draws them, and island.js hands one to a page as corners and as lines.
//   shapesOf(kind, fine)      every shape of a kind, all with the same triangles: { n (corners), idx, list: [{ pos, nor, uv, part, ao, lo, hi }] }, each lying along x, up y, its longest
//                             side 1. fine: 0 plain, 1 fine
//   poseOf(t, heightAt)       how the thing t lies on the ground as it is drawn: { y, q (a turn, x y z w), drop (how far down it goes till nothing of it shows), high (its top over the ground) }
//   shapeOf(t, heightAt)      the thing itself, for a page: { at: [x, y, z], pos, nor, idx, lines }, in metres from `at`, turned as it lies. lines: pairs of corners, few and telling
// A STONE is one of the island's own boulders made small (rock.js shapes: the even ones slabs of level beds, the odd ones worn lumps). A STICK is a dead branch, a little crooked, thicker
// at one end, broken at both, with the stub of a twig or two. A VINE is one long stem let fall: a loop or two over itself, its end trailing off, a few leaves left on it.
import { shapes, noise3 } from './rock.js?v=2';
import { SHAPES } from './loose.js?v=1';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lucky = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
export const PART = { rock: 0, bark: 1, end: 2, stem: 3, leaf: 4 };

// (corners and triangles gathered: part one of PART; u, v what the shader draws by; ao how open the corner is)
class Pile {
  constructor() { this.P = []; this.N = []; this.U = []; this.K = []; this.A = []; this.I = []; this.L = []; }
  put(p, n, u, v, part, ao = 1) { this.P.push(...p); this.N.push(...n); this.U.push(u, v); this.K.push(part); this.A.push(ao); return this.K.length - 1; }
  tri(a, b, c) { this.I.push(a, b, c); }
  // a round stem along a line of points, r(t) thick (half), `sides` round; every ring its first corner twice, so what is drawn round it meets. Ends: 'broken', 'point' or none
  tube(line, r, sides, part, { from = 'broken', to = 'broken', rough = 0, seed = 1, v0 = 0 } = {}) {
    const m = line.length, R = lucky(seed * 7919 + 3); let along = v0, up = [0, 1, 0]; const rings = [];
    for (let i = 0; i < m; i++) {
      const d = unit(sub(line[Math.min(m - 1, i + 1)], line[Math.max(0, i - 1)])); up = unit(sub(up, d.map((x) => x * dot(up, d)))); const side = cross(d, up), t = i / (m - 1), rad = r(t); if (i) along += Math.hypot(...sub(line[i], line[i - 1])); const ring = [];
      for (let s = 0; s <= sides; s++) { const a = (s % sides) / sides * TAU, c = Math.cos(a), n = Math.sin(a), lump = 1 + rough * noise3(line[i][0] * 9 + seed, c * 1.3 + i * 0.37, n * 1.3, seed), o = [0, 1, 2].map((k) => up[k] * c + side[k] * n); ring.push(this.put(line[i].map((x, k) => x + o[k] * rad * lump), o, s / sides, along, part)); }
      if (i) for (let s = 0; s < sides; s++) { const a = rings[i - 1][s], b = rings[i - 1][s + 1], e = ring[s], f = ring[s + 1]; this.tri(a, b, e); this.tri(b, f, e); } rings.push(ring); }
    // (a broken end: its rim torn, its middle standing out or sunk in, all of it bare wood)
    const end = (ring, at, out, r0, how, last) => { if (!how) return; const k = part === PART.stem ? PART.stem : PART.end, rim = []; for (let s = 0; s < sides; s++) { const q = ring[s] * 3, p = [this.P[q], this.P[q + 1], this.P[q + 2]], far = how === 'point' ? 0 : (R() - 0.35) * r0 * 1.5, tip = p.map((x, i) => x + out[i] * far); if (how !== 'point') { this.P.splice(q, 3, ...tip); if (!s) this.P.splice(ring[sides] * 3, 3, ...tip); } rim.push(this.put(tip, unit(out.map((x, i) => x + (tip[i] - at[i]) * 12)), s / sides, 1, k)); }
      const mid = this.put(at.map((x, i) => x + out[i] * r0 * (how === 'point' ? 1.6 : R() < 0.5 ? 1.5 : -0.3)), out, 0.5, 0, k, 0.85); for (let s = 0; s < sides; s++) { const a = rim[s], b = rim[(s + 1) % sides]; if (last) this.tri(a, b, mid); else this.tri(b, a, mid); } };
    end(rings[0], line[0], unit(sub(line[0], line[1])), r(0), from, false); end(rings[m - 1], line[m - 1], unit(sub(line[m - 1], line[m - 2])), r(1), to, true); return rings;
  }
}
// (the outline of an ivy leaf: five blunt lobes, from its stalk round to its stalk, the leaf 1 long)
const LEAF = [[0, 0], [0.2, -0.1], [0.47, 0.05], [0.33, 0.28], [0.5, 0.52], [0.22, 0.55], [0, 1], [-0.22, 0.55], [-0.5, 0.52], [-0.33, 0.28], [-0.47, 0.05], [-0.2, -0.1]];

function stickShape(s, fine) {
  const Y = new Pile(), R = lucky(311 + s * 77), m = fine ? 11 : 6, sides = fine ? 7 : 5, thick = 0.024 + 0.007 * R(), a = [R(), R(), R(), R()], bow = (t) => 0.05 * (a[0] - 0.5) * Math.sin(t * Math.PI) + 0.026 * (a[1] > 0.5 ? 1 : -1) * Math.sin(t * TAU * (1 + 0.5 * a[2]) + a[3] * 6), kink = 0.35 + 0.3 * R(), bend = (R() - 0.5) * 0.18;
  // (a crook where it once forked)
  const at = (t) => [t - 0.5, 0.008 * Math.sin(t * 7 + s), bow(t) + Math.max(0, t - kink) * bend], r = (t) => thick * (1.06 - 0.42 * t) * (1 + 0.16 * Math.exp(-(((t - kink) / 0.045) ** 2)));
  Y.tube(Array.from({ length: m }, (_, i) => at(i / (m - 1))), r, sides, PART.bark, { rough: 0.14, seed: s + 1 });
  // (the stubs: one where it bends, on the outer side; a second further along)
  const stub = (t, side, long, up, k) => { const p = at(t), d = unit([0.72 + 0.3 * R(), up, side]), l0 = p.map((x, i) => x + d[i] * r(t) * 0.3); Y.tube(Array.from({ length: fine ? 4 : 3 }, (_, i) => { const w = i / (fine ? 3 : 2); return l0.map((x, q) => x + d[q] * long * w + (q === 1 ? 0.06 * long * w * w : 0)); }), (w) => thick * k * (1.1 - 0.35 * w), fine ? 5 : 4, PART.bark, { from: null, rough: 0.1, seed: s + 9 + side, v0: 0.4 }); };
  const g = bend > 0 ? -1 : 1; stub(kink, g, 0.07 + 0.09 * R(), 0.25 + 0.3 * R(), 0.55); stub(clamp(kink + 0.24 + 0.16 * R(), 0, 0.93), -g, 0.03 + 0.07 * R(), 0.1 + 0.5 * R(), 0.42);
  Y.L.push(...lineAlong(Array.from({ length: 7 }, (_, i) => at(i / 6)), r)); return Y;
}
// (a stem as a few lines: one down each of its two sides as it lies, one along its top, a square across each end)
function lineAlong(line, r) {
  const out = [], m = line.length, side = line.map((p, i) => { const d = unit(sub(line[Math.min(m - 1, i + 1)], line[Math.max(0, i - 1)])); return unit(cross(d, [0, 1, 0])); }), put = (i, k, h) => { const w = r(i / (m - 1)); return [line[i][0] + side[i][0] * k * w, line[i][1] + h * w, line[i][2] + side[i][2] * k * w]; };
  for (let i = 1; i < m; i++) for (const [k, h] of [[1, 0], [-1, 0], [0, 1]]) out.push(put(i - 1, k, h), put(i, k, h));
  for (const i of [0, m - 1]) for (const [a, b] of [[[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]], [[0, -1], [1, 0]]]) out.push(put(i, ...a), put(i, ...b)); return out;
}
function vineShape(s, fine) {
  const Y = new Pile(), R = lucky(911 + s * 53), m = fine ? 64 : 30, sides = fine ? 5 : 4, r0 = 0.026, long = 4.3 + 0.7 * R(), hand = R() < 0.5 ? 1 : -1, loops = [1.7, 2.3, 1.95, 2.7][s % 4], tail = 0.2 + 0.12 * R(), ph = R() * 6;
  // (its way over the ground: it comes in slack, turns on itself, and trails off)
  let a = R() * TAU, x = 0, z = 0; const line = [], lead = 0.1 + 0.08 * R();
  for (let i = 0; i < m; i++) { const t = i / (m - 1), coil = ease(lead * 0.4, lead + 0.1, t) * (1 - ease(1 - tail - 0.12, 1 - tail + 0.1, t)); line.push([x, 0, z]); const share = 1 - lead * 0.7 - tail; a += hand * (coil * loops * TAU / (m - 1) / share * (1 + 0.45 * Math.sin(t * 15 + ph)) + (1 - coil) * 0.13 * Math.sin(t * 19 + ph)); const l = long / (m - 1); x += Math.cos(a) * l; z += Math.sin(a) * l; }
  // (where it crosses itself it lies over what was there first, and hangs a little either side)
  const y = new Float32Array(m); for (let i = 0; i < m; i++) for (let j = 0; j < i - 4; j++) { const d = Math.hypot(line[i][0] - line[j][0], line[i][2] - line[j][2]); if (d < r0 * 6) y[i] = Math.max(y[i], y[j] + 2.1 * r0 * ease(r0 * 6, r0 * 2, d)); }
  for (let k = 0; k < 3; k++) for (let i = 1; i < m - 1; i++) y[i] = Math.max(y[i], 0.42 * (y[i - 1] + y[i + 1])); line.forEach((p, i) => { p[1] = y[i] + r0 + 0.004 * Math.sin(i * 1.7 + ph); });
  let lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const p of line) { lo = [Math.min(lo[0], p[0]), Math.min(lo[1], p[2])]; hi = [Math.max(hi[0], p[0]), Math.max(hi[1], p[2])]; } for (const p of line) { p[0] -= (lo[0] + hi[0]) / 2; p[2] -= (lo[1] + hi[1]) / 2; }
  const r = (t) => r0 * (1.15 - 0.6 * t); Y.tube(line, r, sides, PART.stem, { to: 'point', rough: 0.22, seed: s + 31 });
  // (its leaves: each on a short stalk's reach from the stem, lying nearly flat, drooping at its edges, mostly toward the young end)
  const leaves = fine ? 15 : 8; for (let k = 0; k < leaves; k++) {
    const t = clamp((k + 0.5 + 0.7 * (R() - 0.5)) / leaves, 0.05, 1), i = clamp(Math.round((0.12 + 0.88 * t ** 0.8) * (m - 1)), 1, m - 2), p = line[i], d = unit(sub(line[i + 1], line[i - 1])), sd = (k % 2 ? 1 : -1), out = unit([d[0] * 0.5 - d[2] * sd, 0, d[2] * 0.5 + d[0] * sd]), size = (0.13 + 0.07 * R()) * (1 - 0.25 * t), tilt = 0.12 + 0.5 * R(), roll = (R() - 0.5) * 0.9, w = [-out[2], 0, out[0]], fw = unit([out[0], tilt, out[2]]), sw = unit([w[0], roll, w[2]]), nn = unit(cross(sw, fw)), up = nn[1] < 0 ? nn.map((v) => -v) : nn, foot = p.map((v, q) => v + fw[q] * size * 0.22 + (q === 1 ? 0.004 : 0)), look = 0.02 + 0.96 * R();
    const put = (u, v) => { const bend = -0.3 * Math.max(0, v - 0.45) ** 2 * 1.6 - 0.28 * u * u; return Y.put(foot.map((q, c) => q + (sw[c] * u + fw[c] * v + up[c] * bend) * size), up, 0.5 + u, v * 0.9 + 0.05 + Math.floor(look * 16) * 2, PART.leaf, 1); };
    const mid = [put(0, 0.32), put(0, 0.66)], rim = LEAF.map(([u, v]) => put(u, v)), N = rim.length; for (let e = 0; e < N; e++) { const a2 = rim[e], b2 = rim[(e + 1) % N], c = e === 5 || e === 6 ? mid[1] : mid[0]; Y.tri(a2, b2, c); } Y.tri(rim[5], mid[1], mid[0]); Y.tri(rim[7], mid[0], mid[1]);
    for (let e = 0; e < N; e++) Y.L.push([rim[e]], [rim[(e + 1) % N]]);
  }
  const few = line.filter((_, i) => i % (fine ? 2 : 1) === 0); for (let i = 1; i < few.length; i++) Y.L.push([few[i - 1][0], few[i - 1][1] + r0, few[i - 1][2]], [few[i][0], few[i][1] + r0, few[i][2]]); return Y;
}
// (what a pile comes to: moved so its middle is at nought, its longest side 1)
function whole(Y, { flat = false } = {}) {
  const n = Y.K.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], Y.P[i]); hi[i % 3] = Math.max(hi[i % 3], Y.P[i]); }
  const k = 1 / Math.max(hi[0] - lo[0], hi[2] - lo[2]), c = [(lo[0] + hi[0]) / 2, flat ? 0 : (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], pos = new Float32Array(n * 3), move = (p) => p.map((v, q) => (v - c[q]) * k), uv = Float32Array.from(Y.U); for (let i = 0; i < n * 3; i++) pos[i] = (Y.P[i] - c[i % 3]) * k;
  const lines = new Float32Array(Y.L.length * 3); Y.L.forEach((p, i) => lines.set(p.length === 1 ? pos.subarray(p[0] * 3, p[0] * 3 + 3) : move(p), i * 3)); return { pos, nor: Float32Array.from(Y.N), uv, part: Uint8Array.from(Y.K), ao: Float32Array.from(Y.A), lo: (lo[1] - c[1]) * k, hi: (hi[1] - c[1]) * k, lines, ...heart(pos) };
}
// (where most of it lies, seen from above, and how wide that is: a vine's is its coil, not its middle)
function heart(pos) { const n = pos.length / 3; let x = 0, z = 0, w = 0; for (let i = 0; i < pos.length; i += 3) { x += pos[i] / n; z += pos[i + 2] / n; } for (let i = 0; i < pos.length; i += 3) w += ((pos[i] - x) ** 2 + (pos[i + 2] - z) ** 2) / n; return { heart: [x, z], round: Math.sqrt(w) }; }
function stoneShape(s, fine) {
  const S = shapes()[s], W = S.levels[fine ? 1 : 0], n = W.n, uv = new Float32Array(n * 2), pos = W.pos.map((v) => v / 2), E = S.levels[0], lines = [], seen = new Set(); let lo = 9, hi = -9, far = 0; for (let i = 0; i < n; i++) { lo = Math.min(lo, pos[i * 3 + 1]); hi = Math.max(hi, pos[i * 3 + 1]); far = Math.max(far, Math.hypot(pos[i * 3], pos[i * 3 + 2])); }
  const k = 0.5 / far; for (let i = 0; i < pos.length; i++) pos[i] *= k; for (let t = 0; t < E.idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = E.idx[t + a], q = E.idx[t + b], key = Math.min(p, q) * 4096 + Math.max(p, q); if (seen.has(key)) continue; seen.add(key); for (const i of [p, q]) for (let c = 0; c < 3; c++) lines.push(E.pos[i * 3 + c] / 2 * k); }
  return { pos, nor: W.nor, uv, part: new Uint8Array(n), ao: new Float32Array(n).fill(1), lo: lo * k, hi: hi * k, lines: Float32Array.from(lines), idx: W.idx };
}
const made = {};
export function shapesOf(kind, fine = 1) {
  const key = kind + (fine ? 1 : 0); if (made[key]) return made[key]; const list = []; let idx = null, n = 0;
  for (let s = 0; s < SHAPES[kind]; s++) { let W, I; if (kind === 'stone') { W = stoneShape(s, fine); I = W.idx; delete W.idx; } else { const Y = kind === 'stick' ? stickShape(s, fine) : vineShape(s, fine); W = whole(Y, { flat: kind === 'vine' }); I = Uint16Array.from(Y.I); }
    if (!idx) { idx = I; n = W.pos.length / 3; } else if (W.pos.length / 3 !== n || I.length !== idx.length || I.some((v, i) => v !== idx[i])) throw new Error(`looseshape.js: ${kind} ${s} has other triangles than the first`); W.idx = I; list.push(W); }
  return (made[key] = { n, idx, list });
}

// ---- how one lies ----
const times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const turned = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const fract = (v) => v - Math.floor(v);
export function poseOf(t, heightAt) {
  const { x, z, size, kind } = t, S = shapesOf(kind, 1).list[t.shape], e = Math.max(0.12, size * 0.42), h = heightAt(x, z), n = unit([heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)]);
  // (the ground's own lean; a stone has settled a little its own way as well)
  const own = kind === 'stone' ? 0.24 : 0.02, up = unit([n[0] + own * (fract(t.seed * 23.1) - 0.5) * 2, n[1], n[2] + own * (fract(t.seed * 51.7) - 0.5) * 2]), l = Math.hypot(up[2], up[0]), lean = l < 1e-6 ? [0, 0, 0, 1] : (() => { const c = Math.sqrt((1 + up[1]) / 2), s = Math.sqrt(Math.max(0, 1 - up[1]) / 2); return [up[2] / l * s, 0, -up[0] / l * s, c]; })();
  const q = times(lean, [0, Math.sin(t.turn / 2), 0, Math.cos(t.turn / 2)]), P = S.pos, step = kind === 'stone' ? 1 : 3; let low = 1e9, top = -1e9, dip = 0; for (let i = 0; i < P.length; i += 3 * step) { const p = turned(q, [P[i] * size, P[i + 1] * size, P[i + 2] * size]), g = heightAt(x + p[0], z + p[2]) - h; low = Math.min(low, p[1] - g); top = Math.max(top, p[1] - g); if (i % 9 === 0) dip = Math.min(dip, g); }
  // (its lowest corner so much of its height under the ground)
  const y = h - low - t.deep * (top - low); return { y, q, high: top - low - t.deep * (top - low), drop: (top - low) * (1 - t.deep) - dip + 0.03, ground: [h, -n[0] / n[1], -n[2] / n[1]] };
}
export function shapeOf(t, heightAt, fine = 1) {
  const S = shapesOf(t.kind, fine), W = S.list[t.shape], O = poseOf(t, heightAt), put = (a, k) => { const out = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) out.set(turned(O.q, [a[i] * k, a[i + 1] * k, a[i + 2] * k]), i); return out; };
  return { at: [t.x, O.y, t.z], pos: put(W.pos, t.size), nor: put(W.nor, 1), idx: W.idx, lines: put(W.lines, t.size) };
}
