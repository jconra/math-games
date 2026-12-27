// WALLS OF BIG STONES, the next tier of the island's fence (Mathozoic Island): a few pieces of dry stone wall, 2 metres long, made once by the Stone Lab's own wall code
// (mathwood-valley/labs/stone/stonewall.js: every joint on this wall is where two of its stones really meet), in this island's pale limestone, and laid stone by stone into the fence's one mesh
// by fencework.js: so a wall of stone goes up course by course, follows the ground, is drawn in two meshes with the rest of the fence, and costs no texture and no draw of its own.
// Asked for only when somebody plans, or has, a wall of stone.
//
//   const S = await makeStones({ way, breathe })     way: how they are laid (WAYS); breathe: awaited between one piece and the next (they take some 15 ms each)
//   S.wall(B, open)     one piece laid: B as in fencework.js; open: [its first end is seen, its second] (else the stones that would lie inside the next piece are left out)
//   S.standing(B, at, seed, { hx, hz, tall, wait })   one tall stone stood on end: they stand where two pieces meet, higher than the wall, and are what is counted
import { buildStoneWall, SHAPES, PALETTES } from '../../mathwood-valley/labs/stone/stonewall.js';
import { COURSES } from './fence.js?v=2';

export const STONE = 5, WALL = { low: -0.35, high: 1.9, foot: 0.85, crown: 0.52, cap: 0.2, pieces: 4 };
// how the stones are laid: style: the Stone Lab's; size: how big; grown: the whole piece built that much smaller and drawn so much larger (the Stone Lab's stones are at most a foot thick); close: its length
// drawn together, so that they are less like planks; core: how dark what is behind them is
export const WAY = 'fitted', WAYS = {
  fitted: { label: 'Big rough stones fitted together', style: 'drystack', size: 0.4, grown: 1.75, close: 0.78, irregularity: 0.5, bulge: 1.2 },
  slabs: { label: 'Flat slabs laid in rows', style: 'ledgestone', size: 0.5, grown: 1.6, close: 0.85, irregularity: 0.5, bulge: 1 },
  blocks: { label: 'Squared blocks, row on row', style: 'mortared', size: 0.5, grown: 1.3, close: 1, irregularity: 0.35, bulge: 1.1, joint: 0.006, mortarDepth: 0.05 },
};
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rect = (W, D) => [[-W / 2, D / 2], [W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2]];
let now = WAYS[WAY];          // (the way the piece being made is laid)
SHAPES.islandWall = { label: 'Island wall', make: (o) => {
  const g = 1 / now.grown, X = g / now.close, cuts = [-X, ...[-1, 1].map((s) => X * (s * 0.34 + 0.22 * (hash(o.seed, 5 + s) - 0.5))), X], c = WALL.crown / 2 * g;
  return { H: WALL.high * g, sections: [{ loop0: rect(2 * X, WALL.foot * g), loop1: rect(2 * X, WALL.crown * g), y0: WALL.low * g, y1: (WALL.high - WALL.cap) * g }], openings: [], top: { y: WALL.high * g, t: WALL.cap * g, over: 0.02 * g, rough: true, rects: cuts.slice(1).map((x1, i) => ({ x0: cuts[i], x1, z0: -c, z1: c, open: { x0: 0, x1: 0, z0: 1, z1: 1 }, ov: { x0: 0, x1: 0, z0: 0.03 * g, z1: 0.03 * g } })) } };
} };
SHAPES.islandSmall = { label: 'Island wall, a bit of it', make: () => ({ H: 0.5, sections: [{ loop0: rect(0.5, 0.5), loop1: rect(0.5, 0.5), y0: 0, y1: 0.5 }], openings: [], top: { y: 0.5, t: 0.1, over: 0, rough: true, rects: [{ x0: -0.25, x1: 0.25, z0: -0.25, z1: 0.25, open: { x0: 1, x1: 1, z0: 1, z1: 1 }, ov: { x0: 0, x1: 0, z0: 0, z1: 0 } }] } }) };
// (the island's own limestone: labs/erosion/rocklook.js PALE, its hard and soft beds, its stripe, and the iron in some of it)
PALETTES.island = { label: 'Island limestone', base: [0.69, 0.675, 0.63], second: [0.6, 0.59, 0.555], dark: [0.43, 0.42, 0.39], rust: [0.64, 0.56, 0.45] };
const code = (c) => c.map((v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2)));

// one made piece taken apart into its stones: a stone is a run of corners of one tint
function apart(o, way) {
  // (drawn as large as it is to be: longer or shorter along than up)
  { const P = o.stone.attributes.position.array, k = way.grown; for (let i = 0; i < P.length; i += 3) { P[i] *= k * way.close; P[i + 1] *= k; P[i + 2] *= k; } const R = o.stone.attributes.aRim.array, U = o.stone.attributes.uv.array; for (let i = 0; i < R.length; i++) R[i] *= k; for (let i = 0; i < U.length; i++) U[i] *= k; }
  const G = o.stone, A = G.attributes, T = A.aTintPaint.array, P = A.position.array, N = A.normal.array, U = A.uv.array, R = A.aRim.array, O = A.aAO.array, I = G.index.array, n = A.position.count, of = new Int32Array(n), out = [];
  for (let i = 0; i < n; i++) { const same = i && T[i * 4] === T[i * 4 - 4] && T[i * 4 + 1] === T[i * 4 - 3] && T[i * 4 + 2] === T[i * 4 - 2]; if (!same) out.push({ from: i, n: 0, I: [], tint: code([T[i * 4], T[i * 4 + 1], T[i * 4 + 2]]), lo: [9, 9, 9], hi: [-9, -9, -9] }); const s = out.at(-1); s.n++; of[i] = out.length - 1; for (let k = 0; k < 3; k++) { s.lo[k] = Math.min(s.lo[k], P[i * 3 + k]); s.hi[k] = Math.max(s.hi[k], P[i * 3 + k]); } }
  for (let i = 0; i < I.length; i += 3) out[of[I[i]]].I.push(I[i], I[i + 1], I[i + 2]);
  for (const s of out) { s.end = s.lo[0] > 0.86 ? 1 : s.hi[0] < -0.86 ? -1 : 0; const y = (s.lo[1] + s.hi[1]) / 2; s.wait = COURSES.at(Math.max(0, Math.min(COURSES.n - 1, Math.floor(COURSES.n * (y - WALL.low) / (WALL.high - WALL.cap / 2 - WALL.low))))); s.far = faces(s, P, N);
    // (the stones along the top are no iron-red ones, and lie a little higher and lower than each other)
    if (y > WALL.high - WALL.cap) { const j = hash(Math.round(s.lo[0] * 1000), 3); s.tint = code(PALETTES.island[j < 0.3 ? 'second' : 'base'].map((v) => Math.pow(v * (0.9 + 0.2 * j), 2.2))); s.up = 0.09 * (hash(Math.round(s.hi[0] * 1000), 4) - 0.6); } else s.up = 0; }
  return { stones: out, P, N, U, R, O };
}
// (far off: the side of it that shows, and its top, as one flat face each)
function faces(s, P, N) {
  const out = []; for (const [k, w] of [[2, 1], [2, -1], [1, 1]]) { let a = 9, b = -9, c = 9, d = -9, m = 0, q = 0; const u = 0, v = k === 2 ? 1 : 2; for (let i = s.from; i < s.from + s.n; i++) { if (N[i * 3 + k] * w < 0.55) continue; const x = P[i * 3 + u], y = P[i * 3 + v]; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); m += P[i * 3 + k]; q++; } if (q < 3 || b - a < 0.08 || d - c < 0.05) continue; out.push({ k, w, a: a + 0.012, b: b - 0.012, c: c + 0.012, d: d - 0.012, at: m / q }); } return out;
}

export async function makeStones({ way: name = WAY, breathe = async () => {} } = {}) {
  const way = WAYS[name] || WAYS[WAY], { style, size, irregularity, bulge, joint = 0, mortarDepth } = way;
  // (the first walls of all are small ones: the code warms up on them, so that no piece takes longer than a picture may)
  for (let i = 0; i < 6; i++) { buildStoneWall({ shape: 'islandSmall', style: 'drystack', size: 0.2, seed: i + 1, palette: 'island' }); await breathe(); }
  const made = []; for (let i = 0; i < WALL.pieces; i++) { now = way; made.push(apart(buildStoneWall({ shape: 'islandWall', style, size, seed: 11 + i * 3, irregularity, bulge, joint, mortarDepth, palette: 'island', colourMix: 0.6 }), way)); await breathe(); }
  return {
    way: name, made, wall(B, open = [false, false]) {
      const { Y, q, piece: p } = B, l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1, tx = (p.b[0] - p.a[0]) / l, tz = (p.b[1] - p.a[1]) / l, seed = p.run.no * 7919 + p.n * 211, W = made[Math.floor(hash(seed, 71) * made.length)], flip = hash(seed, 72) < 0.5 ? -1 : 1, mx = (p.a[0] + p.b[0]) / 2, mz = (p.a[1] + p.b[1]) / 2, kx = l / 2, far = q.rings === 1, kind = Y.kind;
      // (turned about end for end half the time, so that two alike side by side do not look it; each corner on the ground under it, from the ground at a few places along the piece)
      const G = Array.from({ length: 5 }, (_, i) => B.g(p.a[0] + tx * l * i / 4, p.a[1] + tz * l * i / 4)), under = (x) => { const f = Math.max(0, Math.min(3.999, (x + 1) * 2)), i = Math.floor(f); return G[i] + (G[i + 1] - G[i]) * (f - i); };
      const put = (x, y, z, nx, ny, nz, u, v, rim) => { x *= flip; z *= flip; nx *= flip; nz *= flip; const X = x * kx; return Y.at([mx + tx * X - tz * z, under(x) + y, mz + tz * X + tx * z], [tx * nx - tz * nz, ny, tz * nx + tx * nz], u, v, y, rim); };
      Y.kind = STONE; Y.b = [0, 0, 0]; const shown = (s) => !s.end || open[s.end * flip > 0 ? 1 : 0];
      // (what is behind the stones: dark, so that a joint is a joint)
      Y.wait = COURSES.at(COURSES.n - 1) + 0.12; Y.a = [84, 80, 72]; Y.light = 128; Y.ao = 255; Y.strip = 0; const f = WALL.foot / 2 - 0.1, c = WALL.crown / 2 - 0.09, hi = WALL.high - 0.1;
      if (far || q.rings) for (const w of [1, -1]) { const A = [[-1, WALL.low, f * w], [1, WALL.low, f * w], [1, hi, c * w], [-1, hi, c * w]].map(([x, y, z]) => put(x, y, z, 0, 0.1, w, x, y, 1)); if (w > 0) { Y.tri(A[0], A[1], A[2]); Y.tri(A[0], A[2], A[3]); } else { Y.tri(A[0], A[2], A[1]); Y.tri(A[0], A[3], A[2]); } }
      for (const [i, s] of W.stones.entries()) {
        if (!shown(s)) continue; Y.a = s.tint; Y.wait = s.wait + 0.1 * hash(seed, 100 + i); Y.light = Math.round(118 + 20 * hash(seed, 200 + i)); const own = hash(i, 7) * 40;
        if (far) { for (const F of s.far) { const near = F.w * (hash(i, 9) - 0.5) * 0.02, z = F.k === 2 ? (y) => F.at + near + (F.at > 0 ? -1 : 1) * (y - (F.c + F.d) / 2) * (WALL.foot - WALL.crown) / 2 / (WALL.high - WALL.low) : null, C = [[F.a, F.c], [F.b, F.c], [F.b, F.d], [F.a, F.d]].map(([a, b]) => (F.k === 2 ? put(a, b + s.up, z(b), 0, 0.12, F.w, own + a, b, 1) : put(a, F.at + near + s.up, b, 0, 1, 0, own + a, b, 1))); if ((F.k === 2) === F.w > 0) { Y.tri(C[0], C[1], C[2]); Y.tri(C[0], C[2], C[3]); } else { Y.tri(C[0], C[2], C[1]); Y.tri(C[0], C[3], C[2]); } } continue; }
        const o = Y.n - s.from; for (let k = s.from; k < s.from + s.n; k++) { Y.ao = Math.round(255 * Math.min(1, W.O[k])); Y.strip = Math.min(255, Math.round(W.R[k * 2 + 1] * 200)); put(W.P[k * 3], W.P[k * 3 + 1] + s.up, W.P[k * 3 + 2], W.N[k * 3], W.N[k * 3 + 1], W.N[k * 3 + 2], own + W.U[k * 2] * 0.7, W.U[k * 2 + 1] * 0.7, Math.min(1, W.R[k * 2])); } for (const k of s.I) Y.I[Y.i++] = k + o;
      }
      Y.kind = kind; Y.ao = 255;
    },
    standing(B, [x, z], seed, { hx = 0.29, hz = 0.4, tall = 2.22, wait = 0 } = {}) {
      const { Y, q, piece: p } = B, l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1, tx = (p.b[0] - p.a[0]) / l, tz = (p.b[1] - p.a[1]) / l, far = q.rings === 1, kind = Y.kind, g = B.g(x, z), n = far ? 4 : q.sides > 8 ? 12 : 8, rows = far ? [[-0.4, 1.04], [tall, 0.74]] : [[-0.45, 1.08], [0.1, 1.05], [0.7, 0.98], [1.35, 0.93], [tall - 0.2, 0.82], [tall - 0.05, 0.62]], high = tall + 0.16 * (hash(seed, 81) - 0.5), k = high / tall, lean = [(hash(seed, 82) - 0.5) * 0.08, (hash(seed, 83) - 0.5) * 0.06], C = PALETTES.island[['base', 'base', 'second', 'dark', 'rust'][Math.floor(hash(seed, 84) * 5)]].map((v) => Math.pow(v, 2.2));
      Y.kind = STONE; Y.a = code(C); Y.b = [0, 0, 0]; Y.wait = wait; Y.light = Math.round(118 + 22 * hash(seed, 85)); Y.strip = 60; Y.ao = 255; const own = hash(seed, 86) * 40, at = (r, i) => { const [y, f] = rows[r], a = (i + 0.5) / n * 6.2832, c = Math.cos(a), s = Math.sin(a), pw = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.55), w = far ? 1 : 1 + 0.12 * (hash(seed + 5, (i % n) * 7 + r) - 0.5) + 0.1 * (hash(seed + 6, i % n) - 0.5); return [pw(c) * hx * f * w + lean[0] * y / tall, y * k + (r === rows.length - 1 && !far ? 0.07 * (hash(seed + 7, i % n) - 0.5) : 0), pw(s) * hz * f * w + lean[1] * y / tall]; };
      const put = (P, N, u, v, rim) => Y.at([x + tx * P[0] - tz * P[2], g + P[1], z + tz * P[0] + tx * P[2]], [tx * N[0] - tz * N[2], N[1], tz * N[0] + tx * N[2]], u, v, P[1], rim), unit = (v) => { const m = Math.hypot(...v) || 1; return v.map((e) => e / m); };
      // (its sides broad and flat with worn edges: each side its own corners)
      for (let i = 0; i < n; i++) { const a0 = at(0, i), b0 = at(0, i + 1), a1 = at(rows.length - 1, i), N = unit([(b0[2] - a0[2]) * (a1[1] - a0[1]), 0, -(b0[0] - a0[0]) * (a1[1] - a0[1])].map((v) => -v)), out = N[0] * a0[0] + N[2] * a0[2] < 0 ? N.map((v) => -v) : N, w = Math.hypot(b0[0] - a0[0], b0[2] - a0[2]), soft = (P) => unit([out[0] * 0.75 + P[0] / hx * 0.25, 0.1, out[2] * 0.75 + P[2] / hz * 0.25]); let was = null;
        for (let r = 0; r < rows.length; r++) { const A = at(r, i), D = at(r, i + 1), e = r === rows.length - 1 && !far ? 0.03 : 0.06, x0 = put(A, soft(A), own + i * 0.31, A[1], e), x1 = put(D, soft(D), own + i * 0.31 + w, D[1], e); if (was) { Y.tri(was[0], x1, was[1]); Y.tri(was[0], x0, x1); } was = [x0, x1]; } }
      const R = rows.length - 1, top = [0, 0, 0]; for (let i = 0; i < n; i++) { const A = at(R, i); for (let j = 0; j < 3; j++) top[j] += A[j] / n; } top[1] += far ? 0 : 0.06; const m = put(top, [0, 1, 0], own, 0, 1); let was = null, one = null; for (let i = 0; i <= n; i++) { const A = at(R, i % n), v = i < n ? put(A, unit([A[0] * 0.8, 1, A[2] * 0.8]), own + A[0], A[2], 0.05) : one; if (was !== null) Y.tri(m, v, was); else one = v; was = v; }
      Y.kind = kind; Y.ao = 255;
    },
  };
}
