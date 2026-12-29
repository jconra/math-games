// WALLS OF BIG STONES, the next tier of the island's fence (Mathozoic Island): a few pieces of dry stone wall, 2 metres long, laid out once by the Stone Lab's own wall code
// (mathwood-valley/labs/stone/stonewall.js: which stone lies where, how big, no joint over the one below), in this island's pale limestone. Each of its stones is then made here fat and round, as stones a child
// carried would be: its corners worn off, its face swelling out, small ones wedged in where several meet. fencework.js lays them stone by stone into the fence's one mesh: so a wall of stone goes up course by
// course, follows the ground, is drawn in two meshes with the rest of the fence, and costs no texture and no draw of its own. Asked for only when somebody plans, or has, a wall of stone.
//
//   const S = await makeStones({ way, breathe })     way: how they are laid (WAYS); breathe: awaited between one piece and the next (they take some 15 ms each)
//   S.wall(B)           one piece laid: B as in fencework.js. Its ends lie inside the standing stones
//   S.standing(B, at, seed, { hx, hz, tall, wait })   one tall stone stood on end: they stand where two pieces meet, higher than the wall, and are what is counted
import { buildStoneWall, SHAPES, PALETTES } from '../../mathwood-valley/labs/stone/stonewall.js';
import { COURSES } from './fence.js?v=6';

export const STONE = 5, WALL = { low: -0.35, high: 1.9, foot: 0.7, crown: 0.46, cap: 0.22, pieces: 4, core: [116, 112, 102] };
// how the stones are laid: size, irregularity: the Stone Lab's; grown: the whole piece laid out that much smaller and drawn so much larger; wide: its lengths drawn out so much more; worn: how much of each side
// goes with its corners; fat: how far a stone swells out, of its smaller width; apart: between two, metres; wedge: small stones where several meet
export const WAY = 'fitted', WAYS = {
  fitted: { label: 'Big round stones, small ones between', size: 0.4, irregularity: 0.75, grown: 1.35, wide: 1, worn: 0.3, fat: 0.3, apart: 0.012, wedge: 0.075 },
  slabs: { label: 'Flat slabs laid in rows', size: 0.3, irregularity: 0.45, grown: 1.2, wide: 1.9, worn: 0.14, fat: 0.24, apart: 0.01, wedge: 0 },
  blocks: { label: 'Squared blocks, row on row', size: 0.42, irregularity: 0.12, grown: 1.3, wide: 1.15, worn: 0.09, fat: 0.13, apart: 0.012, wedge: 0 },
};
const mix = (a, b, t) => a + (b - a) * t, hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rect = (W, D) => [[-W / 2, D / 2], [W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2]];
let now = WAYS[WAY];          // (the way the piece being made is laid)
SHAPES.islandWall = { label: 'Island wall', make: (o) => {
  const g = 1 / now.grown, X = 1.04 * g / now.wide, c = WALL.crown / 2 * g;
  return { H: WALL.high * g, sections: [{ loop0: rect(2 * X, WALL.foot * g), loop1: rect(2 * X, WALL.crown * g), y0: WALL.low * g, y1: (WALL.high - WALL.cap) * g }], openings: [], top: { y: WALL.high * g, t: WALL.cap * g, over: 0, rough: true, rects: [{ x0: -X, x1: X, z0: -c, z1: c, open: { x0: 0, x1: 0, z0: 1, z1: 1 }, ov: { x0: 0, x1: 0, z0: 0, z1: 0 } }] } };
} };
SHAPES.islandSmall = { label: 'Island wall, a bit of it', make: () => ({ H: 0.5, sections: [{ loop0: rect(0.5, 0.5), loop1: rect(0.5, 0.5), y0: 0, y1: 0.5 }], openings: [], top: { y: 0.5, t: 0.1, over: 0, rough: true, rects: [{ x0: -0.25, x1: 0.25, z0: -0.25, z1: 0.25, open: { x0: 1, x1: 1, z0: 1, z1: 1 }, ov: { x0: 0, x1: 0, z0: 0, z1: 0 } }] } }) };
// (the island's own limestone: labs/erosion/rocklook.js PALE, its hard and soft beds, its stripe, and the iron in some of it)
PALETTES.island = { label: 'Island limestone', base: [0.69, 0.675, 0.63], second: [0.6, 0.59, 0.555], dark: [0.43, 0.42, 0.39], rust: [0.62, 0.565, 0.48] };
const code = (c) => c.map((v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2)));

// ONE PIECE, from the Stone Lab's: where each of its stones lies on the wall's two faces (the corners that lie on its outline: rim 0), and those made round. The ones round the wall's ends are left out
// (simple: a ring less to each, and no small ones: for a machine that has little to spare)
function rounded(o, way, seed, simple = false) {
  const G = o.stone.attributes, T = G.aTintPaint.array, Q = G.position.array, R0 = G.aRim.array, n = G.position.count, P = [], N = [], U = [], R = [], O = [], stones = [], laid = []; let was = null;
  for (let i = 0; i < n; i++) { if (!was || T[i * 4] !== was.t[0] || T[i * 4 + 1] !== was.t[1] || T[i * 4 + 2] !== was.t[2]) laid.push(was = { t: [T[i * 4], T[i * 4 + 1], T[i * 4 + 2]], c: [], z: [9, -9] }); const x = Q[i * 3] * way.grown * way.wide, y = Q[i * 3 + 1] * way.grown, z = Q[i * 3 + 2] * way.grown; was.z = [Math.min(was.z[0], z), Math.max(was.z[1], z)]; if (R0[i * 2] < 0.002 && !was.c.some((q) => Math.hypot(q[0] - x, q[1] - y) < 0.012)) was.c.push([x, y, z]); }
  const face = (y) => WALL.foot / 2 + (WALL.crown - WALL.foot) / 2 * (y - WALL.low) / (WALL.high - WALL.low), at = (x, y, z, n, rim, ao) => { P.push(x, y, z); const l = Math.hypot(...n) || 1; N.push(n[0] / l, n[1] / l, n[2] / l); U.push(x, y); R.push(rim); O.push(ao); return P.length / 3 - 1; };
  // (a stone of these corners, worn, on the face `side`: a ring down in the joint, its shoulder, its brow, its middle. Each of its own hand, so that none is a cushion)
  function stone(C, side, { worn, fat, tint, wait, wedge = false, id }) {
    const s = { from: P.length / 3, n: 0, I: [], tint, wait, up: 0, wedge, far: [] }, m = C.length, cx = C.reduce((t, c) => t + c[0], 0) / m, cy = C.reduce((t, c) => t + c[1], 0) / m, ring = []; for (let i = 0; i < m; i++) { const a = C[i], b = C[(i + 1) % m]; if (worn) ring.push([mix(a[0], b[0], worn), mix(a[1], b[1], worn)], [mix(b[0], a[0], worn), mix(b[1], a[1], worn)]); else ring.push(a); }
    const k = ring.length, small = Math.min(Math.max(...C.map((c) => c[0])) - Math.min(...C.map((c) => c[0])), Math.max(...C.map((c) => c[1])) - Math.min(...C.map((c) => c[1]))), out = Math.max(0.04, Math.min(0.16, small * fat)), rows = [];
    const plain = simple || wedge || small < 0.13, last = plain ? 1 : 2; for (const [r, [inn, up, nz, ao]] of (plain ? [[0, -0.05, 0.35, 0.62], [0.3, 0.75, 1.1, 0.95]] : [[0, -0.05, 0.35, 0.62], [0.1, 0.5, 0.75, 0.9], [0.42, 0.93, 2.4, 1]]).entries()) rows.push(ring.map(([x, y], i) => { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1, h = r ? 0.28 * (hash(id * 31 + i, r) - 0.5) : 0, e = Math.max(0.2, 1 - inn * (1 + h)), X = cx + dx * e - (r === 0 ? dx / d * way.apart / 2 : 0), Y = cy + dy * e - (r === 0 ? dy / d * way.apart / 2 : 0); return at(X, Y, side * (face(Y) + (r ? out * up * (1 + h * 0.8) : up)), [dx / d, dy / d + 0.1 * r, side * nz], (1 - e) * d, ao); }));
    const mid = at(cx + 0.1 * small * (hash(id, 41) - 0.5), cy + 0.1 * small * (hash(id, 42) - 0.5), side * (face(cy) + out), [0, 0.1, side], small / 2, 1), tri = (a, b, c) => (side > 0 ? s.I.push(a, b, c) : s.I.push(a, c, b));
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; for (let r = 0; r < last; r++) { tri(rows[r][i], rows[r][j], rows[r + 1][j]); tri(rows[r][i], rows[r + 1][j], rows[r + 1][i]); } tri(rows[last][i], rows[last][j], mid); }
    s.n = P.length / 3 - s.from; const X = ring.map((q) => q[0]), Y = ring.map((q) => q[1]); if (!wedge) s.far.push({ k: 2, w: side, a: Math.min(...X) + 0.015, b: Math.max(...X) - 0.015, c: Math.min(...Y) + 0.015, d: Math.max(...Y) - 0.015, at: side * (face(cy) + out * 0.6), poly: (worn > 0.12 && small > 0.16 ? ring : C).map(([x, y]) => [cx + (x - cx) * 0.94, cy + (y - cy) * 0.94]) }); stones.push(s); return s;
  }
  const course = (y) => COURSES.at(Math.max(0, Math.min(COURSES.n - 1, Math.floor(COURSES.n * (y - WALL.low) / (WALL.high - WALL.cap / 2 - WALL.low))))), meet = [];
  for (const [i, l] of laid.entries()) {
    const side = l.z[0] > 0.12 ? 1 : l.z[1] < -0.12 ? -1 : 0; if (!side || l.c.length < 3) continue; let C = l.c.map(([x, y]) => [Math.max(-0.93, Math.min(0.93, x)), Math.min(y, WALL.high - WALL.cap)]); const cx = C.reduce((t, c) => t + c[0], 0) / C.length, cy = C.reduce((t, c) => t + c[1], 0) / C.length; if (cy > WALL.high - WALL.cap - 0.02) continue;
    C = C.map((c) => [c, Math.atan2(c[1] - cy, c[0] - cx)]).sort((a, b) => a[1] - b[1]).map((c) => c[0]); const w = Math.max(...C.map((c) => c[0])) - Math.min(...C.map((c) => c[0])); if (w < 0.07 || C.every((c) => Math.abs(c[0]) > 0.74)) continue; stone(C, side, { worn: way.worn, fat: way.fat, tint: code(l.t), wait: course(cy), id: seed * 97 + i }); for (const [x, y] of C) if (Math.abs(x) < 0.8 && y > WALL.low + 0.3 && y < WALL.high - WALL.cap - 0.04) { const q = meet.find((q) => q.side === side && Math.hypot(q.x / q.n - x, q.y / q.n - y) < 0.1); if (q) { q.x += x; q.y += y; q.n++; q.t = l.t; } else meet.push({ x, y, n: 1, side, t: l.t }); }
  }
  // (small ones knocked into the gaps where three stones or more meet)
  if (way.wedge && !simple) for (const [i, q] of meet.entries()) { if (q.n < 2) continue; const x = q.x / q.n, y = q.y / q.n, id = seed * 131 + i, r = way.wedge * (0.75 + 0.6 * hash(id, 1)), C = Array.from({ length: 5 }, (_, k) => { const a = (k + 0.4 * hash(id, k + 2)) / 5 * 6.2832; return [x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 0.85]; }); stone(C, q.side, { worn: 0, fat: 0.42, tint: code(q.t.map((v) => v * (0.82 + 0.3 * hash(id, 9)))), wait: course(y) + 0.1, wedge: true, id }); }
  // (and along the top fat ones laid across, each its own height, none of them red with iron)
  const cuts = [-0.95]; while (cuts.at(-1) < 0.6) cuts.push(cuts.at(-1) + 0.36 + 0.24 * hash(seed, 300 + cuts.length)); cuts[cuts.length - 1] = 0.95; if (cuts.length > 2 && cuts.at(-1) - cuts.at(-2) < 0.3) cuts.splice(-2, 1);
  for (let c = 0; c + 1 < cuts.length; c++) {
    const id = seed * 53 + c, x0 = cuts[c] + 0.008, x1 = cuts[c + 1] - 0.008, y0 = WALL.high - WALL.cap - 0.04, y1 = WALL.high + 0.1 * (hash(id, 2) - 0.45), hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = WALL.crown / 2 + 0.05 + 0.04 * hash(id, 3), t = hash(id, 4), s = { from: P.length / 3, n: 0, I: [], tint: code(PALETTES.island[t < 0.3 ? 'second' : 'base'].map((v) => Math.pow(v * (0.9 + 0.2 * t), 2.2))), wait: COURSES.at(COURSES.n - 1), up: 0, wedge: false, far: [] }, m = 8, rows = [], pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e), sq = 0.4 + (0.3 - way.worn) * 0.5, bow = Math.min(0.55, 0.3 + way.worn);
    // (round about its length: a ring at each end, two shoulders)
    for (const [f, r] of [[-1, 0.7], [-0.72, 1], [0.72, 1], [1, 0.7]]) rows.push(Array.from({ length: m }, (_, i) => { const a = (i + 0.5) / m * 6.2832, j = 1 + 0.12 * (hash(id * 7 + i, f > 0 ? 6 : 5) - 0.5), y = pw(Math.sin(a), bow) * r * j, z = pw(Math.cos(a), sq) * r * j; return at((x0 + x1) / 2 + f * hx, (y0 + y1) / 2 + y * hy, z * hz, [f * (r < 1 ? 1.1 : 0.25), Math.sin(a), Math.cos(a)], r < 1 ? 0 : 0.2 * hx, r < 1 ? 0.72 : 1); }));
    for (let r = 0; r < 3; r++) for (let i = 0; i < m; i++) { const j = (i + 1) % m; s.I.push(rows[r][i], rows[r + 1][j], rows[r][j], rows[r][i], rows[r + 1][i], rows[r + 1][j]); } for (const [r, w] of [[0, -1], [3, 1]]) { const c0 = at((x0 + x1) / 2 + w * hx * 1.02, (y0 + y1) / 2, 0, [w, 0, 0], 0.05, 0.7); for (let i = 0; i < m; i++) { const j = (i + 1) % m; if (w > 0) s.I.push(rows[r][i], c0, rows[r][j]); else s.I.push(rows[r][j], c0, rows[r][i]); } }
    s.n = P.length / 3 - s.from; for (const w of [1, -1]) s.far.push({ k: 2, w, a: x0, b: x1, c: y0, d: y1 - 0.02, at: w * hz }); s.far.push({ k: 1, w: 1, a: x0, b: x1, c: -hz, d: hz, at: y1 - 0.02 }); stones.push(s);
  }
  return { stones, P, N, U, R, O };
}

export async function makeStones({ way: name = WAY, breathe = async () => {} } = {}) {
  const way = WAYS[name] || WAYS[WAY], { size, irregularity } = way;
  // (the first walls of all are small ones: the code warms up on them, so that no piece takes longer than a picture may)
  for (let i = 0; i < 6; i++) { buildStoneWall({ shape: 'islandSmall', style: 'mortared', size: 0.2, seed: i + 1, palette: 'island' }); await breathe(); }
  const made = []; for (let i = 0; i < WALL.pieces; i++) { now = way; const seed = 11 + i * 3, W = buildStoneWall({ shape: 'islandWall', style: 'mortared', size, seed, irregularity, joint: 0, palette: 'island', colourMix: 0.6 }); await breathe(); made.push([rounded(W, way, seed), rounded(W, way, seed, true)]); await breathe(); }
  return {
    way: name, made, wall(B) {
      const { Y, q, piece: p } = B, l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1, tx = (p.b[0] - p.a[0]) / l, tz = (p.b[1] - p.a[1]) / l, seed = p.run.no * 7919 + p.n * 211, W = made[Math.floor(hash(seed, 71) * made.length)][q.stones ? 0 : 1], flip = hash(seed, 72) < 0.5 ? -1 : 1, mx = (p.a[0] + p.b[0]) / 2, mz = (p.a[1] + p.b[1]) / 2, kx = l / 2, far = q.rings === 1, kind = Y.kind;
      // (turned about end for end half the time, so that two alike side by side do not look it; each corner on the ground under it, from the ground at a few places along the piece)
      const G = Array.from({ length: 5 }, (_, i) => B.g(p.a[0] + tx * l * i / 4, p.a[1] + tz * l * i / 4)), under = (x) => { const f = Math.max(0, Math.min(3.999, (x + 1) * 2)), i = Math.floor(f); return G[i] + (G[i + 1] - G[i]) * (f - i); };
      let off = 0, fell = null; const put = (x, y, z, nx, ny, nz, u, v, rim) => { z += off; x *= flip; z *= flip; if (fell) { y += fell.y; z += fell.z; } nx *= flip; nz *= flip; const X = x * kx; return Y.at([mx + tx * X - tz * z, under(x) + y, mz + tz * X + tx * z], [tx * nx - tz * nz, ny, tz * nx + tx * nz], u, v, y, rim); };
      Y.kind = STONE; Y.b = [0, 0, 0];
      // (clawed at and leant on for long: a gap opens in its top, wider and deeper, and the stones out of it lie at its foot, most of them outside. How far down the gap goes at x, -1 to 1 along the piece)
      const H = Y.hurt, deep = H ? Math.max(0, H.k - 0.28) / 0.72 : 0, xm = (hash(seed, 75) - 0.5) * 0.6, gap = (x) => (deep ? 1.15 * deep * Math.max(0, Math.min(1, 1.5 - Math.abs(x - xm) / (0.3 + 0.35 * deep))) : 0), outer = H && -H.n[0] * tz + H.n[2] * tx > 0 ? -1 : 1;
      const falls = (s, i) => { if (!deep) return null; const B1 = (s.box ||= (() => { let x = 0, y = 0, low = 9, n = 0; for (let k = s.from; k < s.from + s.n; k++, n++) { x += W.P[k * 3]; y += W.P[k * 3 + 1] + s.up; low = Math.min(low, W.P[k * 3 + 1] + s.up); } return { x: x / n, y: y / n, low }; })()), x = B1.x * flip, k = Math.max(0, Math.min(1, (B1.y - (WALL.high - gap(x))) / 0.14)); if (!k) return null; const z = outer * (hash(seed, 500 + i) < 0.22 ? -1 : 1) * (0.56 + 0.42 * hash(seed, 600 + i)), X = x * kx, g = B.g(mx + tx * X - tz * z, mz + tz * X + tx * z) - under(x); return { y: (g - 0.05 - B1.low) * k * k, z: z * Math.min(1, k * 1.6) }; };
      // (what is behind the stones: their own colour in shade, so that a joint is a joint and no hole)
      Y.wait = COURSES.at(COURSES.n - 1) + 0.12; Y.a = WALL.core; Y.light = 128; Y.ao = 255; Y.strip = 0; const f = WALL.foot / 2 - 0.035, c = WALL.crown / 2 - 0.035, hi = WALL.high - 0.07;
      if (deep) { const n = 8, cut = (x) => { const y = hi - Math.min(1.3, gap(x) * 1.05 + (gap(x) > 0 ? 0.1 : 0)); return [y, f + (c - f) * (y - WALL.low) / (hi - WALL.low)]; }; for (let i = 0; i < n; i++) { const x0 = -1 + 2 * i / n, x1 = x0 + 2 / n, [y0, c0] = cut(x0 * flip), [y1, c1] = cut(x1 * flip); for (const w of [1, -1]) { const V = [[x0, WALL.low, f], [x1, WALL.low, f], [x1, y1, c1], [x0, y0, c0]].map(([x, y, z]) => put(x, y, z * w, 0, 0.1, w, x, y, 1)); if (w > 0) { Y.tri(V[0], V[1], V[2]); Y.tri(V[0], V[2], V[3]); } else { Y.tri(V[0], V[2], V[1]); Y.tri(V[0], V[3], V[2]); } } const T = [[x0, y0, c0], [x1, y1, c1], [x1, y1, -c1], [x0, y0, -c0]].map(([x, y, z]) => put(x, y, z, 0, 1, 0, x, z, 1)); Y.tri(T[0], T[1], T[2]); Y.tri(T[0], T[2], T[3]); } }
      else { const A = [[-1, WALL.low, f], [1, WALL.low, f], [1, hi, c], [-1, hi, c]], ring = (w) => A.map(([x, y, z]) => put(x, y, z * w, 0, 0.1, w, x, y, 1)), F = ring(1), K = ring(-1), T = [[-1, c], [1, c], [1, -c], [-1, -c]].map(([x, z]) => put(x, hi, z, 0, 1, 0, x, z, 1)); Y.tri(F[0], F[1], F[2]); Y.tri(F[0], F[2], F[3]); Y.tri(K[0], K[2], K[1]); Y.tri(K[0], K[3], K[2]); Y.tri(T[0], T[1], T[2]); Y.tri(T[0], T[2], T[3]); }
      for (const [i, s] of W.stones.entries()) {
        Y.a = s.tint; Y.wait = s.wait + 0.1 * hash(seed, 100 + i); Y.light = Math.round(118 + 20 * hash(seed, 200 + i)); const own = hash(i, 7) * 40;
        // (and one stone after another stands loose, a hand's breadth out of its bed)
        fell = falls(s, i); off = !fell && Y.hurt && hash(seed, 300 + i) < Y.hurt.k * 0.8 - 0.1 ? (hash(seed, 400 + i) - 0.5) * 0.26 * Y.hurt.k : 0;
        if (far) { for (const F of s.far) {
          // (far off each stone is its own outline, flat: a round one stays round)
          if (F.poly) { Y.ao = 236; const f0 = (y) => F.at - Math.sign(F.at) * (y - (F.c + F.d) / 2) * (WALL.foot - WALL.crown) / 2 / (WALL.high - WALL.low), V = F.poly.map(([a, b]) => put(a, b, f0(b), 0, 0.12, F.w, own + a, b, 1)); for (let k = 1; k + 1 < V.length; k++) if (F.w > 0) Y.tri(V[0], V[k], V[k + 1]); else Y.tri(V[0], V[k + 1], V[k]); Y.ao = 255; continue; }
          const near = F.w * (hash(i, 9) - 0.5) * 0.02, z = F.k === 2 ? (y) => F.at + near + (F.at > 0 ? -1 : 1) * (y - (F.c + F.d) / 2) * (WALL.foot - WALL.crown) / 2 / (WALL.high - WALL.low) : null, C = [[F.a, F.c], [F.b, F.c], [F.b, F.d], [F.a, F.d]].map(([a, b]) => (F.k === 2 ? put(a, b + s.up, z(b), 0, 0.12, F.w, own + a, b, 1) : put(a, F.at + near + s.up, b, 0, 1, 0, own + a, b, 1))); if ((F.k === 2) === F.w > 0) { Y.tri(C[0], C[1], C[2]); Y.tri(C[0], C[2], C[3]); } else { Y.tri(C[0], C[2], C[1]); Y.tri(C[0], C[3], C[2]); } } continue; }
        Y.strip = s.wedge ? 6 : 14; const o = Y.n - s.from; for (let k = s.from; k < s.from + s.n; k++) { Y.ao = Math.round(255 * Math.min(1, W.O[k]));  put(W.P[k * 3], W.P[k * 3 + 1] + s.up, W.P[k * 3 + 2], W.N[k * 3], W.N[k * 3 + 1], W.N[k * 3 + 2], own + W.U[k * 2] * 0.7, W.U[k * 2 + 1] * 0.7, Math.min(1, W.R[k])); } for (const k of s.I) Y.I[Y.i++] = k + o;
      }
      off = 0; fell = null; Y.kind = kind; Y.ao = 255;
    },
    standing(B, [x, z], seed, { hx = 0.33, hz = 0.5, tall = 2.2, wait = 0 } = {}) {
      const { Y, q, piece: p } = B, l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1, tx = (p.b[0] - p.a[0]) / l, tz = (p.b[1] - p.a[1]) / l, far = q.rings === 1, kind = Y.kind, g = B.g(x, z), n = far ? 4 : q.sides > 8 ? 12 : 8, rows = far ? [[-0.4, 1.04], [tall, 0.74]] : [[-0.45, 1.08], [0.1, 1.05], [0.7, 0.98], [1.35, 0.93], [tall - 0.2, 0.82], [tall - 0.05, 0.62]], high = tall + 0.16 * (hash(seed, 81) - 0.5), k = high / tall, lean = [(hash(seed, 82) - 0.5) * 0.08, (hash(seed, 83) - 0.5) * 0.06], C = PALETTES.island[['base', 'base', 'second', 'second', 'dark'][Math.floor(hash(seed, 84) * 5)]].map((v) => Math.pow(v, 2.2));
      Y.kind = STONE; Y.a = code(C); Y.b = [0, 0, 0]; Y.wait = wait; Y.light = Math.round(118 + 22 * hash(seed, 85)); Y.strip = 60; Y.ao = 255; const own = hash(seed, 86) * 40, at = (r, i) => { const [y, f] = rows[r], a = (i + 0.5) / n * 6.2832, c = Math.cos(a), s = Math.sin(a), pw = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.72), w = far ? 1 : 1 + 0.16 * (hash(seed + 5, (i % n) * 7 + r) - 0.5) + 0.2 * (hash(seed + 6, i % n) - 0.5); return [pw(c) * hx * f * w + lean[0] * y / tall, y * k + (r === rows.length - 1 && !far ? 0.07 * (hash(seed + 7, i % n) - 0.5) : 0), pw(s) * hz * f * w + lean[1] * y / tall]; };
      const put = (P, N, u, v, rim) => Y.at([x + tx * P[0] - tz * P[2], g + P[1], z + tz * P[0] + tx * P[2]], [tx * N[0] - tz * N[2], N[1], tz * N[0] + tx * N[2]], u, v, P[1], rim), unit = (v) => { const m = Math.hypot(...v) || 1; return v.map((e) => e / m); };
      // (its sides broad and flat with worn edges: each side its own corners)
      for (let i = 0; i < n; i++) { const a0 = at(0, i), b0 = at(0, i + 1), a1 = at(rows.length - 1, i), N = unit([(b0[2] - a0[2]) * (a1[1] - a0[1]), 0, -(b0[0] - a0[0]) * (a1[1] - a0[1])].map((v) => -v)), out = N[0] * a0[0] + N[2] * a0[2] < 0 ? N.map((v) => -v) : N, w = Math.hypot(b0[0] - a0[0], b0[2] - a0[2]), soft = (P) => unit([out[0] * 0.4 + P[0] / hx * 0.6, 0.1, out[2] * 0.4 + P[2] / hz * 0.6]); let was = null;
        for (let r = 0; r < rows.length; r++) { const A = at(r, i), D = at(r, i + 1), e = r === rows.length - 1 && !far ? 0.03 : 0.06, x0 = put(A, soft(A), own + i * 0.31, A[1], e), x1 = put(D, soft(D), own + i * 0.31 + w, D[1], e); if (was) { Y.tri(was[0], x1, was[1]); Y.tri(was[0], x0, x1); } was = [x0, x1]; } }
      const R = rows.length - 1, top = [0, 0, 0]; for (let i = 0; i < n; i++) { const A = at(R, i); for (let j = 0; j < 3; j++) top[j] += A[j] / n; } top[1] += far ? 0 : 0.06; const m = put(top, [0, 1, 0], own, 0, 1); let was = null, one = null; for (let i = 0; i <= n; i++) { const A = at(R, i % n), v = i < n ? put(A, unit([A[0] * 0.8, 1, A[2] * 0.8]), own + A[0], A[2], 0.05) : one; if (was !== null) Y.tri(m, v, was); else one = v; was = v; }
      Y.kind = kind; Y.ao = 255;
    },
  };
}
