// WAYS UP AND WAYS THROUGH: the whole island joined (island rounds three and four; Rivers: "Way up", "Join the pieces").
// The game's maker, 2026-12-08: "It would be nice if the upper Mesa was accessible. I want it to also be realistic." Then,
// on round three's way up: "Narrower: more like a gorge, where a herd goes up a few at a time", and on the pieces of
// ground a big animal cannot leave: "Join them: a valley or a low pass through the thinnest cliff between the big
// pieces, and a way up onto every high top big enough to graze, so the animals can roam the whole island ... Maybe if
// both sides could make it up to the top it would be good." A big animal walks ground up to 35 degrees.
//
// What nature leaves on a rainy table mountain is a gorge: a stream off the top cuts back into the rim (on the real
// tepuis and on Table Mountain the ways up are such gorges), its walls standing steep in the rock, and the rock it brings
// down lies below its mouth as a fan of rubble. Between two stretches of low ground parted by a band of cliff, the same
// stream's work leaves a valley cut through the thinnest place, a saddle worn down in a ridge, or a stretch of cliff
// fallen into a slope of rubble. All of these are one thing here: a WAY, a floor laid along a line from one stretch of
// ground to the other, cut down into the land where the land stands higher (a gorge, its walls steep rock) and built up
// with rubble where it lies lower (a fan or a fallen slope, its sides at the rubble's own slope). The floor's height
// along the line is the one that moves the least ground while never climbing steeper than "Way up slope", rubble
// counting three times what is cut (it must come from somewhere), so a way is mostly cut into the land: a gorge into a
// high top, a notch through a ridge, a valley through a band of cliff.
//
// Made by the Rivers stage as its last work, on the land the rivers have finished (so the valleys it comes down into
// are where they will be), and then worked on by every later stage like any other ground: the rain gullies it, the
// weather and the crumbling wear its walls, the lakes stage runs its stream down it. (Laid in the Big shapes stage
// instead, the rivers cut the whole top's water down it into a gorge a hundred metres deep.)
//
// pickWays (plain JavaScript, on any height map; the Rivers stage gives it the land at 512 cells) finds them:
//   1. the stretches of ground a big animal can walk (gentler than `gentle` degrees at this size, so a little stricter
//      than 35 on the finished land, which the rain roughens; never the sea; a neck of two cells or less does not join),
//   2. the biggest stretch of low ground is the main one; every other stretch of at least `minHa` hectares (and the
//      highest top in any case) is joined to it, the high tops first, then the rest, the biggest first: of every place
//      on its edge and every way out from there (up to 45 degrees off straight out, as far as `maxRun` metres, straight,
//      bent or wiggled), the way whose floor (bestFloor, worked out exactly) moves the least ground; a way never runs
//      along a top's edge as a shelf, never crosses another way's walls, never lowers or buries another way's floor, never
//      heaps rubble higher than most of its climb (a causeway); laid on the plan's land and the stretches found again, it
//      is kept only if the stretch is then joined, else the next best is tried,
//      The straight line only chooses where a way goes: its course is then found as a stream or a weak line in the rock
//      would take it (routeWay: the cheapest walk within a band round the line, toward the lower ground, by the rock's
//      own grain), its width changing along it, its walls steep only where it is cut deep, its ends opening out,
//   3. and the highest top gets `ups` ways up in all, from different sides (at least 110 degrees apart round it), the
//      second preferring a stretch of ground the first did not come down onto: "both sides could make it up to the top".
//   pickWays({ h, n, world, height, sea, slope, wide, wallDeg, minHa, ups, gentle, maxRun, why }) -> { ways: [way], pieces, top }
//   way: { A, B: [x, z] its two ends (metres from the middle; A the lower), bend, wig (m: how far its middle bends),
//   len (m), prof (WAY_N heights of its floor from A to B), half (WAY_N half widths of its floor), lo, hi (m: its ends'
//   floor), deep (m: the deepest it is cut), fill (m: the most rubble laid), up (true: onto a high top), cost (m3) }
//   layWay(px, n, world, way, seed) lays one into a land (rock in px[4c], loose ground in px[4c + 1]); layWays all.
// Then, in the Lakes stage, on the finished land: keepWay works each way's floor into one even slope again, as its stream
// keeps its bed (the crumbling drops rubble on a gorge's floor and the rain cuts steps in it), and mendPieces lays a track
// across any narrow neck the rain or the crumbling broke between a stretch and the main one (never up a cliff), once
// before the lakes and the river beds and once, a few metres at most, after them.
export const WAY_N = 256;          // the floor's height and width kept at this many places along each way
export const WAY_WALL = 3.7;       // a gorge's walls: this much up for each metre out (75 degrees: the island's rock stands in
                                   // cliffs of 80 and more; a little less, so the crumbling keeps them standing)
export const WAY_FAN = 0.58;       // the rubble's slope at the sides of a fan or a fallen slope: this much down a metre (30 degrees)
export const WAY_OPEN = 2;         // where the way is hardly cut (a fan, a saddle) its floor is this much wider than in the gorge
export const WAY_RUBBLE = 3;       // a cubic metre of rubble laid counts as this many cut
export const WAY_MAXFILL = 120;    // rubble never heaped higher than this over the ground (a gorge's fan, a fallen stretch of cliff)
export const WAY_MAXFILL_UP = 200; // onto a high top too small for a gorge to climb all its height: a slope of fallen cliff this high

const D2R = Math.PI / 180;
// (a value noise for the floor's small bumps and the walls' wobble: smooth, seeded, the same in every run)
const hsh = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function vnoise(x, y, s) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hsh(i, j, s) * (1 - a) + hsh(i + 1, j, s) * a) * (1 - b) + (hsh(i, j + 1, s) * (1 - a) + hsh(i + 1, j + 1, s) * a) * b - 0.5; }
const fbm = (x, y, s) => vnoise(x, y, s) + 0.5 * vnoise(2.03 * x + 7.1, 2.03 * y + 3.3, s + 1) + 0.25 * vnoise(4.1 * x + 1.7, 4.1 * y + 9.2, s + 2);

// a way's line: from A to B, bent to one side by `bend` at its middle and wiggled by `wig` (an S), t from 0 to 1
export function wayPoint(w, t) {
  // (or a line through points, `pts`, [x, z] each, with `cum` the length along it at each)
  if (w.pts) { if (!w.cum) { w.cum = [0]; for (let i = 1; i < w.pts.length; i++) w.cum.push(w.cum[i - 1] + Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1])); }
    const P = w.pts, C = w.cum, d = Math.max(0, Math.min(1, t)) * C[C.length - 1]; let lo = 0, hi = C.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C[m] <= d) lo = m; else hi = m; }
    const u = C[hi] > C[lo] ? (d - C[lo]) / (C[hi] - C[lo]) : 0; return [P[lo][0] + (P[hi][0] - P[lo][0]) * u, P[lo][1] + (P[hi][1] - P[lo][1]) * u]; }
  const dx = w.B[0] - w.A[0], dz = w.B[1] - w.A[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, o = (w.bend || 0) * Math.sin(Math.PI * t) + (w.wig || 0) * Math.sin(2 * Math.PI * t);
  return [w.A[0] + dx * t + nx * o, w.A[1] + dz * t + nz * o];
}

// THE FLOOR along a line (every ds metres), the ground across it at five places: g[0] the middle, g[1] and g[2] the
// floor's two edges (half either side), g[3] and g[4] further out on each side (half + 40 m), where its walls or the
// rubble's sides would reach. The floor's heights z, never climbing more than tanA a metre, that move the least ground:
// across the floor what is cut and what is built up (rubble counting `rubble` times), and at each edge the wall's wedge
// up to the ground further out (as steep as `wall`) or the rubble's wedge down to the edge (as steep as `fan`). None
// built over the sea (ground under sea + 3), none below sea + 2, both ends meeting the ground (within `tol`). Worked out
// exactly (dynamic programming over heights a quarter of the most it may climb in a step apart).
export function sectionCost(g, k, z, { half = 15, wall = WAY_WALL, fan = WAY_FAN, rubble = WAY_RUBBLE, sea = 0, maxFill = WAY_MAXFILL } = {}) {
  let a = 0;
  if (z - g[0][k] > maxFill) return Infinity;
  // (no rubble laid out into the sea: the floor's middle over water)
  if (g[0][k] < sea + 0.5 && z > g[0][k] + 1) return Infinity;
  for (const [gv, w] of [[g[0][k], half], [g[1][k], half / 2], [g[2][k], half / 2]]) { const d = gv - z; if (d >= 0) a += w * d; else a -= w * rubble * d; }
  for (const [e, o] of [[g[1][k], g[3][k]], [g[2][k], g[4][k]]]) { const d = Math.max(e, o) - z; if (d >= 0) a += d * d / (2 * wall); else a += rubble * d * d / (2 * fan); }
  return a;
}
export function bestFloor(g, ds, tanA, opt = {}) {
  // (the way may begin wherever canStart(k) and end wherever canEnd(k) along the line, where it meets the ground)
  const { sea = 0, tol = 2 } = opt, G0 = g[0], L = G0.length, canStart = opt.canStart || ((k) => k === 0), canEnd = opt.canEnd || ((k) => k === L - 1);
  let lo = Infinity, hi = -Infinity; for (let k = 0; k < L; k++) { lo = Math.min(lo, G0[k]); hi = Math.max(hi, G0[k]); }
  lo = Math.max(lo, sea + 2); if (hi < lo) hi = lo;
  const q = tanA * ds / 4, M = Math.max(1, Math.ceil((hi - lo) / q) + 1), W = 4, START = 100;
  const cost = (k, z) => ds * sectionCost(g, k, z, opt), on = (k, m) => Math.abs(lo + m * q - Math.max(G0[k], lo)) <= tol;
  let prev = new Float64Array(M).fill(Infinity), cur = new Float64Array(M); const back = new Int8Array(L * M);
  let bestV = Infinity, bestK = -1, bestM = -1;
  for (let k = 0; k < L; k++) {
    for (let m = 0; m < M; m++) {
      let b = Infinity, bj = 0;
      if (k > 0) for (let j = Math.max(0, m - W); j <= Math.min(M - 1, m + W); j++) if (prev[j] < b) { b = prev[j]; bj = j - m; }
      const fresh = on(k, m) && canStart(k);
      if (b === Infinity && !fresh) { cur[m] = Infinity; continue; }
      const c = cost(k, lo + m * q);
      if (fresh && c <= b + c) { cur[m] = c; back[k * M + m] = START; } else { cur[m] = b + c; back[k * M + m] = bj; }
      if (cur[m] < bestV && on(k, m) && canEnd(k)) { bestV = cur[m]; bestK = k; bestM = m; }
    }
    [prev, cur] = [cur, prev];
  }
  if (bestK < 0 || !(bestV < Infinity)) return { z: null, cost: Infinity };
  const z = Float32Array.from(G0); let k0 = 0;
  for (let k = bestK, m = bestM; k >= 0; k--) { z[k] = lo + m * q; const bj = back[k * M + m]; if (bj === START) { k0 = k; break; } m += bj; }
  return { z, cost: bestV, from: k0, to: bestK };
}

// LAY A WAY into a land: for every cell near its line, the nearest place along it (t) and how far off it lies; the
// floor there (with small bumps), cut down with steep walls where the land stands higher, built up with rubble falling
// away at its own slope where it lies lower (not past either end). px: rock in [4c], loose ground in [4c + 1]; cutting
// takes the loose ground first, then rock; rubble is loose ground. Returns how many cells changed.
export function layWay(px, n, world, w, seed = 1, floor = null, used = null) {
  const cell = world / n, Lw = w.len || Math.hypot(w.B[0] - w.A[0], w.B[1] - w.A[1]), K = Math.max(8, Math.ceil(Lw / (cell * 0.5)));
  const P = []; for (let k = 0; k <= K; k++) P.push(wayPoint(w, k / K));
  const zAt = (t) => { const f = t * (WAY_N - 1), i = Math.min(WAY_N - 2, Math.floor(f)), u = f - i; return [w.prof[i] * (1 - u) + w.prof[i + 1] * u, w.half[i] * (1 - u) + w.half[i + 1] * u]; };
  // (how far out it can reach: the deepest cut's walls, the highest rubble's sides)
  const wall = w.wall || WAY_WALL, reach = Math.max(...w.half) * 1.3 * 1.7 + Math.max(w.deep || 0, 1) / wall + Math.min(w.deep || 0, 40) / 1.2 + Math.max(w.fill || 0, 1) / WAY_FAN + 2 * cell, rc = Math.ceil(reach / cell);
  // (each cell's nearest point: stamped from the points along the line, nearest wins)
  const best = new Map();
  for (let k = 0; k <= K; k++) { const ci = Math.floor((P[k][0] + world / 2) / cell), cj = Math.floor((P[k][1] + world / 2) / cell);
    for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) { if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const x = (i + 0.5) * cell - world / 2, z = (j + 0.5) * cell - world / 2, d = Math.hypot(x - P[k][0], z - P[k][1]); if (d > reach) continue;
      const c = j * n + i, b = best.get(c); if (!b || d < b[0]) best.set(c, [d, k]); } }
  let changed = 0;
  for (const [c, [d0, k0]] of best) {
    const x = ((c % n) + 0.5) * cell - world / 2, zz = (Math.floor(c / n) + 0.5) * cell - world / 2;
    // (finer between the stamped points round the nearest one)
    let bd = d0, bt = k0 / K; for (let s = -4; s <= 4; s++) { const t = Math.max(0, Math.min(1, (k0 + s / 4) / K)), p = wayPoint(w, t), e = Math.hypot(x - p[0], zz - p[1]); if (e < bd) { bd = e; bt = t; } }
    const [zf, hw0] = zAt(bt), h = px[c * 4] + px[c * 4 + 1];
    // (its width changes along it, broad and fine, as a stream's valley does; and within 90 m of either end its walls lean back
    // and its floor opens out, so it meets the land as a valley does, not as a cut ending in a wall)
    const sAt = bt * Lw, open = 1 - Math.min(1, Math.min(sAt, Lw - sAt) / 60), flare = open * open * (3 - 2 * open);
    const rough = w.smooth ? 0.35 : 1, z = zf + (w.smooth ? 0.3 : 1.2) * fbm(x / 35, zz / 35, seed + 802);
    const hw = hw0 * (1 + rough * (0.34 * fbm(sAt / 110, 2.5, seed + 803) + 0.16 * fbm(sAt / 28, 7.5, seed + 804))) * (1 + 0.5 * flare), side = Math.max(0, bd - hw);
    // (the walls stand steep only where it is cut deep: a cut of a few metres has banks of 30 degrees, a valley's, and
    // the steep wall comes in as it deepens past 15 m; within 60 m of an end the walls lean back too)
    const dep = h - z, dk = Math.max(0, Math.min(1, (dep - 5) / 10)), steep = Math.min(wall, 0.58) + (wall - Math.min(wall, 0.58)) * dk * dk * (3 - 2 * dk);
    const wallE = steep * (1 - flare) + Math.min(steep, 1.2) * flare;
    const onFloor = bd < hw;
    // (cut: the floor and its walls; rubble: the floor and its sides, faded out at both ends so it never buries the ground
    // the way comes down onto)
    let to = Math.min(h, z + side * wallE);
    const ends = Math.max(0, Math.min(1, Math.min(sAt, Lw - sAt) / 90)), pile = z - side * WAY_FAN;
    if (pile > to) to += (pile - to) * ends;
    // (the floor marked walkable for the plan; another way's floor this one cuts or buries no longer is; what it moves
    // more than 3 m kept, so a later way does not cross it)
    if (floor) { if (onFloor) floor[c] = Math.abs(to - h) > 1 ? 2 : Math.max(1, floor[c]); else if (Math.abs(to - h) > 3) floor[c] = 0; }
    if (used && Math.abs(to - h) > 3) used[c] = 1;
    if (Math.abs(to - h) < 1e-4 && !(onFloor && w.bed > 0)) continue;
    if (to < h) { const cut = h - to, e = Math.min(px[c * 4 + 1], cut); px[c * 4 + 1] -= e; px[c * 4] -= cut - e; } else px[c * 4 + 1] += to - h;
    // (the floor a bed of loose stones and gravel `bed` m deep where it is cut into rock, as a stream's bed is)
    if (onFloor && w.bed > 0 && to < h + 0.5) { const r = Math.max(0, w.bed - px[c * 4 + 1]); px[c * 4] -= r; px[c * 4 + 1] += r; }
    changed++;
  }
  return changed;
}
// THE STREAM KEEPS ITS BED (the Lakes stage, on the finished land): down a gorge the crumbling has dropped rubble on
// the floor and the rain has cut steps in it; the stream that runs down it spreads the rubble and wears the steps into one
// even slope again, as a mountain stream keeps its bed. Along each way's line: the ground's height there, and the floor
// that moves the least of it while never climbing steeper than `slope` (bestFloor), from its foot to its head; that
// floor laid `half` m either side of the line, its sides no steeper than `side` degrees (it never leaves a new step).
// Returns how many cells changed.
export function keepWay(px, n, world, w, { slope = 26, half = 7, side = 30, seed = 1 } = {}) {
  const cell = world / n, len = w.len || Math.hypot(w.B[0] - w.A[0], w.B[1] - w.A[1]), K = Math.max(8, Math.ceil(len / cell)), ds = len / K;
  const H = (x, z) => { const fx = Math.max(0, Math.min(n - 1.001, (x + world / 2) / cell - 0.5)), fz = Math.max(0, Math.min(n - 1.001, (z + world / 2) / cell - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = (j * n + i) * 4;
    const h = (q) => px[q] + px[q + 1]; return (h(c) * (1 - u) + h(c + 4) * u) * (1 - v) + (h(c + n * 4) * (1 - u) + h(c + n * 4 + 4) * u) * v; };
  const g = [0, 1, 2, 3, 4].map(() => new Float32Array(K + 1)), offs = [0, -half, half, -half - 8, half + 8];
  for (let k = 0; k <= K; k++) { const t = k / K, p = wayPoint(w, t), p0 = wayPoint(w, Math.max(0, t - 0.005)), p1 = wayPoint(w, Math.min(1, t + 0.005)), d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nx = -(p1[1] - p0[1]) / d, nz = (p1[0] - p0[0]) / d;
    for (let f = 0; f < 5; f++) g[f][k] = H(p[0] + nx * offs[f], p[1] + nz * offs[f]); }
  // (it begins and ends on the ground in the first and the last tenth of the way: past those it is left as it is)
  const f = bestFloor(g, ds, Math.tan(slope * D2R), { half, wall: Math.tan(side * D2R), rubble: 1.5, maxFill: 60, sea: -1e9, tol: 0.6, canStart: (k) => k <= K * 0.1, canEnd: (k) => k >= K * 0.9 });
  if (!f.z) return 0;
  const prof = new Float32Array(WAY_N), wid = new Float32Array(WAY_N).fill(half);
  for (let i = 0; i < WAY_N; i++) { const q = i / (WAY_N - 1) * K, k = Math.min(K - 1, Math.floor(q)), u = q - k; prof[i] = f.z[k] * (1 - u) + f.z[k + 1] * u; }
  let deep = 0, fill = 0; for (let k = 0; k <= K; k++) { deep = Math.max(deep, g[0][k] - f.z[k]); fill = Math.max(fill, f.z[k] - g[0][k]); }
  // (the ground as it lies, so plants grow on it as on the ground round it: a bed of loose gravel laid on it drew as bare
  // brown blocks from the air)
  return layWay(px, n, world, { A: w.A, B: w.B, bend: w.bend, wig: w.wig, pts: w.pts, cum: w.cum, len, prof, half: wid, deep, fill, wall: Math.tan(side * D2R), bed: 0, smooth: true }, seed);
}
// THE PIECES KEPT JOINED (the Lakes stage, on the finished land, after keepWay): the rain and the crumbling can still
// break a narrow neck the ways and the land's own slopes left between two stretches (a rill across it, a slip of rubble).
// Wherever a stretch of `minHa` or more a big animal can walk (no steeper than `lim`, the finished land's own cells) is
// apart from the biggest, the way across with the least too-steep ground in it (walking round where it can), and along
// it a track `half` m either side of its line, worked into an even slope no steeper than `slope` with sides no steeper
// than `side`, as the stream or the slip that broke it would leave it. Where that would need a ramp of more than a few
// metres (a cliff, a high top) it is left apart. Returns the tracks made ({ pts, len, lo, hi, cut, fill, ha }).
export function mendPieces(px, n, world, { sea = 0, minHa = 3, lim = 34, slope = 26, half = 5, side = 30, seed = 1, rounds = 3, why = null, block = null, maxCut = null } = {}) {
  const N = n * n, cell = world / n, hgt = new Float32Array(N), tl = Math.tan(lim * D2R), made = [], failed = new Set();
  const dist = new Float32Array(N), prev = new Int32Array(N), hk = new Float32Array(N * 2), hv = new Int32Array(N * 2);
  for (let round = 0; round < rounds; round++) {
    for (let c = 0; c < N; c++) hgt[c] = px[c * 4] + px[c * 4 + 1];
    const m = new Uint8Array(N), land = new Uint8Array(N);
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const c = y * n + x; land[c] = hgt[c] > sea + 0.3 && !(block && block[c]) ? 1 : 0;
      m[c] = land[c] && Math.hypot(hgt[c + 1] - hgt[c - 1], hgt[c + n] - hgt[c - n]) / (2 * cell) <= tl ? 1 : 0; }
    const L = label(m, n); let big = 0; for (let k = 1; k < L.size.length; k++) if (L.size[k] > L.size[big]) big = k;
    const minC = minHa * 1e4 / (cell * cell), P = [];
    for (let k = 0; k < L.size.length; k++) if (k !== big && L.size[k] >= minC && !failed.has(k + ':' + L.size[k])) P.push(k);
    if (!P.length) break;
    // (from the biggest stretch out: the way to every cell with the least too-steep ground in it, and the least climb over
    // that ground (so a low neck, never a cliff up onto a top), eight ways, never over the sea)
    dist.fill(Infinity); prev.fill(-1); let hn = 0;
    const push = (k, v) => { let c = hn++; hk[c] = k; hv[c] = v; while (c > 0) { const p = (c - 1) >> 1; if (hk[p] <= hk[c]) break; [hk[p], hk[c]] = [hk[c], hk[p]]; [hv[p], hv[c]] = [hv[c], hv[p]]; c = p; } };
    const pop = () => { const v = hv[0]; hn--; hk[0] = hk[hn]; hv[0] = hv[hn]; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let q = c; if (l < hn && hk[l] < hk[q]) q = l; if (r < hn && hk[r] < hk[q]) q = r; if (q === c) break; [hk[q], hk[c]] = [hk[c], hk[q]]; [hv[q], hv[c]] = [hv[c], hv[q]]; c = q; } return v; };
    for (let c = 0; c < N; c++) if (L.comp[c] === big) { const x = c % n, y = (c / n) | 0; let edge = false; for (let d = 0; d < 4 && !edge; d++) { const q = c + [1, -1, n, -n][d]; if (L.comp[q] !== big) edge = true; } if (edge) { dist[c] = 0; push(0, c); } else dist[c] = 0; }
    const want = new Set(P), reached = new Map();
    while (hn > 0 && hn < N * 2 - 16) { const c = pop(), d = dist[c]; if (d > 6000) break;
      const k = L.comp[c]; if (k >= 0 && k !== big && want.has(k) && !reached.has(k)) { reached.set(k, c); if (reached.size === want.size) break; continue; }
      const x = c % n, y = (c / n) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 1 || yy < 1 || xx >= n - 1 || yy >= n - 1) continue; const q = yy * n + xx;
        if (!land[q] || L.comp[q] === big) continue; const st = (dx && dy ? 1.414 : 1) * cell, nd = d + (m[q] ? st : 4 * st + 6 * Math.abs(hgt[q] - hgt[c])); if (nd < dist[q]) { dist[q] = nd; prev[q] = c; push(nd, q); } } }
    let any = false;
    for (const k of P) {
      const c0 = reached.get(k); if (c0 == null) { failed.add(k + ':' + L.size[k]); continue; }
      // (the line: from the piece back to the biggest stretch, smoothed, run on 60 m into each)
      const cells = []; for (let c = c0; c >= 0; c = prev[c]) cells.push(c);
      let pts = cells.map((c) => [((c % n) + 0.5) * cell - world / 2, (Math.floor(c / n) + 0.5) * cell - world / 2]);
      if (pts.length < 2) pts.push([pts[0][0] + cell, pts[0][1]]);
      // (smoothed only a little: it keeps the bends of the ground it found its way over)
      pts = pts.map((p, i) => { let sx = 0, sz = 0, w = 0; for (let j = Math.max(0, i - 2); j <= Math.min(pts.length - 1, i + 2); j++) { sx += pts[j][0]; sz += pts[j][1]; w++; } return i === 0 || i === pts.length - 1 ? p : [sx / w, sz / w]; });
      const ext = (a, b) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, u = [(a[0] - b[0]) / d, (a[1] - b[1]) / d]; return [a[0] + u[0] * 60, a[1] + u[1] * 60]; };
      pts = [ext(pts[0], pts[Math.min(3, pts.length - 1)]), ...pts, ext(pts[pts.length - 1], pts[Math.max(0, pts.length - 4)])];
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const w = { pts, cum, len: cum[cum.length - 1] }, K = Math.max(8, Math.ceil(w.len / cell)), ds = w.len / K;
      const H = (x, z) => { const fx = Math.max(0, Math.min(n - 1.001, (x + world / 2) / cell - 0.5)), fz = Math.max(0, Math.min(n - 1.001, (z + world / 2) / cell - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = j * n + i;
        return (hgt[c] * (1 - u) + hgt[c + 1] * u) * (1 - v) + (hgt[c + n] * (1 - u) + hgt[c + n + 1] * u) * v; };
      const g = [0, 1, 2, 3, 4].map(() => new Float32Array(K + 1)), cq = new Int32Array(K + 1), offs = [0, -half, half, -half - 8, half + 8];
      for (let q = 0; q <= K; q++) { const t = q / K, p = wayPoint(w, t), p0 = wayPoint(w, Math.max(0, t - 0.5 / K)), p1 = wayPoint(w, Math.min(1, t + 0.5 / K)), d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nx = -(p1[1] - p0[1]) / d, nz = (p1[0] - p0[0]) / d;
        for (let f = 0; f < 5; f++) g[f][q] = H(p[0] + nx * offs[f], p[1] + nz * offs[f]); const i = Math.floor((p[0] + world / 2) / cell), j = Math.floor((p[1] + world / 2) / cell); cq[q] = i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; }
      const f = bestFloor(g, ds, Math.tan(slope * D2R), { half, wall: Math.tan(side * D2R), rubble: 1.5, maxFill: 20, sea, tol: 0.6, canStart: (q) => cq[q] >= 0 && L.comp[cq[q]] === k, canEnd: (q) => cq[q] >= 0 && L.comp[cq[q]] === big });
      if (!f.z) { failed.add(k + ':' + L.size[k]); if (why) { why.mendFailed = (why.mendFailed || 0) + 1; (why.mendLog = why.mendLog || []).push({ ha: +(L.size[k] * cell * cell / 1e4).toFixed(1), len: Math.round(w.len), at: pts[1].map(Math.round), dh: Math.round(Math.max(...g[0]) - Math.min(...g[0])) }); } continue; }
      let cut = 0, fill = 0; for (let q = f.from; q <= f.to; q++) { cut = Math.max(cut, g[0][q] - f.z[q]); fill = Math.max(fill, f.z[q] - g[0][q]); }
      // (a long way round is no broken neck: over 300 m it is left apart, but for a big stretch)
      if ((f.to - f.from) * ds > 300 && L.size[k] * cell * cell < 2e5) { failed.add(k + ':' + L.size[k]); if (why) why.mendLong = (why.mendLong || 0) + 1; continue; }
      // (deeper than 25 m it is no broken neck but a cliff: left apart; for a big stretch, of 20 ha or more, up to 60 m:
      // a low saddle the rain and the crumbling took too steep)
      if (cut > (maxCut ?? (L.size[k] * cell * cell >= 2e5 ? 60 : 25)) || (maxCut != null && fill > maxCut)) { failed.add(k + ':' + L.size[k]); if (why) { why.mendDeep = (why.mendDeep || 0) + 1; (why.mendLog = why.mendLog || []).push({ ha: +(L.size[k] * cell * cell / 1e4).toFixed(1), len: Math.round(w.len), cut: Math.round(cut) }); } continue; }
      const prof = new Float32Array(WAY_N); for (let i = 0; i < WAY_N; i++) { const qq = i / (WAY_N - 1) * K, q = Math.min(K - 1, Math.floor(qq)), u = qq - q; prof[i] = f.z[q] * (1 - u) + f.z[q + 1] * u; }
      layWay(px, n, world, { ...w, prof, half: new Float32Array(WAY_N).fill(half), deep: cut, fill, wall: Math.tan(side * D2R), bed: 0, smooth: true }, seed);
      made.push({ pts: [wayPoint(w, f.from / K), wayPoint(w, f.to / K)].map((p) => p.map(Math.round)), len: Math.round((f.to - f.from) * ds), cut: +cut.toFixed(1), fill: +fill.toFixed(1), ha: +(L.size[k] * cell * cell / 1e4).toFixed(1) });
      any = true;
    }
    if (!any) break;
  }
  return made;
}
export function layWays(px, n, world, ways, seed = 1) { let c = 0; for (const w of ways) c += layWay(px, n, world, w, seed); return c; }

// (the stretches: cells of `m` joined eight ways; returns comp per cell (-1 off) and each one's size in cells)
function label(m, n) {
  const N = n * n, comp = new Int32Array(N).fill(-1), st = new Int32Array(N), size = [];
  for (let s = 0; s < N; s++) { if (!m[s] || comp[s] >= 0) continue; let sp = 0, sz = 0; st[sp++] = s; comp[s] = size.length;
    while (sp) { const c = st[--sp], x = c % n, y = (c / n) | 0; sz++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const q = yy * n + xx; if (m[q] && comp[q] < 0) { comp[q] = size.length; st[sp++] = q; } } }
    size.push(sz); }
  return { comp, size };
}

export function pickWays({ h, n, world, height, sea = 0, slope = 18, wide = 30, wallDeg = 75, bed = 2, minHa = 3, ups = 2, gentle = 28, maxRun = 1600, seed = 1, why = null }) {
  const N = n * n, cell = world / n, seaL = sea == null ? -1e9 : sea, tanA = Math.tan(slope * D2R), tg = Math.tan(gentle * D2R), half = wide / 2;
  const hh = Float32Array.from(h), px = new Float32Array(N * 4); for (let c = 0; c < N; c++) px[c * 4] = hh[c];
  const floor = new Uint8Array(N), used = new Uint8Array(N), wall = Math.tan(wallDeg * D2R), ways = [], minCells = Math.max(4, Math.round(Math.min(minHa, 1e6) * 1e4 / (cell * cell))), ds = cell;
  // THE STRETCHES on the land as it is now (after the ways laid so far): gentle, not the sea, a neck of two cells or less
  // not joining (the stretch is thinned by a cell and grown back, so a neck that thin is cut; the finished land's rain
  // and crumbling leave such a neck too steep as often as not)
  const stretches = () => {
    for (let c = 0; c < N; c++) hh[c] = px[c * 4] + px[c * 4 + 1];
    const g = new Uint8Array(N), m = new Uint8Array(N);
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const c = y * n + x; g[c] = hh[c] > seaL + 1 && Math.hypot(hh[c + 1] - hh[c - 1], hh[c + n] - hh[c - n]) / (2 * cell) < tg ? 1 : 0; }
    const thin = new Uint8Array(N); for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const c = y * n + x; thin[c] = g[c] && g[c - 1] && g[c + 1] && g[c - n] && g[c + n] ? 1 : 0; }
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const c = y * n + x; m[c] = g[c] && (thin[c] || thin[c - 1] || thin[c + 1] || thin[c - n] || thin[c + n]) ? 1 : 0; }
    // (a way's own floor is walkable however narrow: it was laid no steeper than the slope asked (2 where it was cut or
    // built up, 1 where it ran on the ground as it was))
    // (and a cell round it, so its two ends meet the ground they come down onto however the walls and the fan fall there)
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const c = y * n + x; if (!floor[c]) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = c + dy * n + dx; if (hh[q] > seaL + 1) m[q] = 1; } }
    const L = label(m, n); let big = 0; for (let k = 1; k < L.size.length; k++) if (L.size[k] > L.size[big]) big = k;
    return { ...L, big };
  };
  let st = stretches(); if (!st.size.length) return null;
  const first = st; // (the stretches before any way, for the report and for "a stretch the first way did not come down onto")
  // the highest top: the biggest stretch within a fifth of the land's height of the highest ground
  let maxH = -1e9; for (let c = 0; c < N; c++) maxH = Math.max(maxH, hh[c]);
  const thr = maxH - 0.2 * height;
  const meanH = (L, k) => { let s = 0, c = 0; for (let i = 0; i < N; i++) if (L.comp[i] === k) { s += hh[i]; c++; } return c ? s / c : 0; };
  const H = (x, z) => { const fx = Math.max(0, Math.min(n - 1.001, (x + world / 2) / cell - 0.5)), fz = Math.max(0, Math.min(n - 1.001, (z + world / 2) / cell - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = j * n + i;
    return (hh[c] * (1 - u) + hh[c + 1] * u) * (1 - v) + (hh[c + n] * (1 - u) + hh[c + n + 1] * u) * v; };
  const cellOf = (x, z) => { const i = Math.floor((x + world / 2) / cell), j = Math.floor((z + world / 2) / cell); return i < 1 || j < 1 || i >= n - 1 || j >= n - 1 ? -1 : j * n + i; };

  // THE BEST WAY from the stretch `inP` to the ground `inT`: every edge cell of P, looking out the way away from P and up to
  // 45 degrees either side, along the line to the first cell of T (no sea between, no more than maxRun); the line run
  // back into P (as far as a gorge may be cut back into it) and on a little into T. Each line first costed roughly (cut
  // only, rubble only and three blends between, every one within the slope), the forty cheapest then worked out exactly,
  // straight, bent either way and wiggled. `ok(foot)` may turn feet away (a second way up onto the same top).
  function bestWay(inP, inT, ok = null, score = null, maxFill = WAY_MAXFILL, headOk = null) {
    const cand = [], dbg = why ? { noHit: 0, rough: 0, roughInf: 0, sea: 0, shelf: 0, cross: 0, dpInf: 0 } : null; if (why) (why.tries = why.tries || []).push(dbg);
    const back = Math.min(900, 0.9 * height / tanA), nb = Math.ceil(back / ds), nf = Math.ceil(maxRun / ds);
    const gs = [0, 1, 2, 3, 4].map(() => new Float32Array(nb + nf + 8)), offs = [0, -half, half, -half - 40, half + 40];
    for (let y = 3; y < n - 3; y++) for (let x = 3; x < n - 3; x++) {
      const c = y * n + x; if (!inP(c) || (inP(c - 1) && inP(c + 1) && inP(c - n) && inP(c + n))) continue;
      let ox = 0, oy = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (inP((y + dy) * n + x + dx)) { ox -= dx; oy -= dy; }
      if (Math.hypot(ox, oy) < 1e-6) continue;
      const rx = (x + 0.5) * cell - world / 2, rz = (y + 0.5) * cell - world / 2;
      for (let turn = -45; turn <= 45; turn += 15) {
        const a = Math.atan2(oy, ox) + turn * D2R, ux = Math.cos(a), uz = Math.sin(a);
        let hit = -1; for (let k = 1; k <= nf; k++) { const q = cellOf(rx + ux * k * ds, rz + uz * k * ds); if (q < 0 || hh[q] < seaL + 1) break; if (inT(q)) { hit = k; break; } }
        if (hit < 0) { if (dbg) dbg.noHit++; continue; }
        if (ok && !ok(rx + ux * hit * ds, rz + uz * hit * ds)) continue;
        // (back into P: on over small rough spots inside it, to the last of its cells before it ends)
        // (and with P's ground on both sides of it: a gorge cut into P, not a shelf along its edge)
        let kb = 0; for (let k = 1, gap = 0; k <= nb && gap < 4; k++) { const x0 = rx - ux * k * ds, z0 = rz - uz * k * ds, q = cellOf(x0, z0); if (q < 0) break;
          const ql = cellOf(x0 + uz * (half + 40), z0 - ux * (half + 40)), qr = cellOf(x0 - uz * (half + 40), z0 + ux * (half + 40));
          if (inP(q) && (k * ds < 60 || (ql >= 0 && qr >= 0 && inP(ql) && inP(qr)))) { kb = k; gap = 0; } else gap++; }
        // (and on past the first cell of T as far as the floor needs to come down to it at the slope, over T's ground)
        const need = Math.ceil((H(rx - ux * kb * ds, rz - uz * kb * ds) - H(rx + ux * hit * ds, rz + uz * hit * ds)) / tanA / ds) - kb + 6;
        let ke = hit + 4; for (let k = hit + 5; k <= Math.min(nf, need); k++) { const q = cellOf(rx + ux * k * ds, rz + uz * k * ds); if (q < 0 || hh[q] < seaL + 2) break; ke = k; }
        const L = kb + ke + 1;
        for (let k = -kb; k <= ke; k++) for (let f = 0; f < 5; f++) gs[f][k + kb] = H(rx + ux * k * ds - uz * offs[f], rz + uz * k * ds + ux * offs[f]);
        const rough = roughCost(gs, L, kb, kb + hit);
        if (dbg) dbg[rough < Infinity ? 'rough' : 'roughInf']++;
        if (rough < Infinity) cand.push({ rough: rough * (score ? score(rx + ux * hit * ds, rz + uz * hit * ds) : 1), S: [rx - ux * kb * ds, rz - uz * kb * ds], E: [rx + ux * ke * ds, rz + uz * ke * ds], fP: kb / (L - 1), fT: (kb + hit) / (L - 1) });
      }
    }
    cand.sort((p, q) => p.rough - q.rough);
    const fin = [], tried = new Set();
    for (const k0 of cand) {
      if (fin.length >= 24 || tried.size >= 120) break;
      const key = k0.S.map((v) => Math.round(v / 60)).join() + '/' + k0.E.map((v) => Math.round(v / 60)).join(); if (tried.has(key)) continue; tried.add(key);
      const len = Math.hypot(k0.E[0] - k0.S[0], k0.E[1] - k0.S[1]);
      for (const [bend, wig] of [[0, 0], [0.08 * len, 0], [-0.08 * len, 0], [0.05 * len, 0.04 * len], [-0.05 * len, -0.04 * len]]) {
        const w = { A: k0.S, B: k0.E, bend, wig }, K = Math.max(4, Math.ceil(len / ds)), g = [0, 1, 2, 3, 4].map(() => new Float32Array(K + 1)), cq = new Int32Array(K + 1);
        let sea = false, shelf = 0; for (let k = 0; k <= K; k++) { const p = wayPoint(w, k / K), p0 = wayPoint(w, Math.max(0, k / K - 0.01)), p1 = wayPoint(w, Math.min(1, k / K + 0.01)), dl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nx = -(p1[1] - p0[1]) / dl, nz = (p1[0] - p0[0]) / dl;
          cq[k] = cellOf(p[0], p[1]); if (cq[k] < 0) { sea = true; break; } for (let f = 0; f < 5; f++) g[f][k] = H(p[0] + nx * offs[f], p[1] + nz * offs[f]);
          // (bent too, where it runs in P it has P's ground on both sides, but for 80 m where it comes out through P's edge)
          const qc = cellOf(p[0], p[1]); if (inP(qc)) { const ql = cellOf(p[0] + nx * offs[3], p[1] + nz * offs[3]), qr = cellOf(p[0] + nx * offs[4], p[1] + nz * offs[4]); if (!(ql >= 0 && inP(ql) && qr >= 0 && inP(qr))) shelf += len / K; } }
        // (and never through another way's walls or rubble for more than 40 m: no gorge crossing a gorge)
        let cross = 0; for (let k = 0; k <= K && !sea; k++) if (used[cq[k]]) cross += len / K;
        if (sea || shelf > 80 || cross > 40) { if (dbg) dbg[sea ? 'sea' : shelf > 80 ? 'shelf' : 'cross']++; continue; }
        const f = bestFloor(g, len / K, tanA, { ...SO, maxFill, canStart: (k) => k <= k0.fP * K + 0.5 && inP(cq[k]) && !used[cq[k]] && (!headOk || headOk(cq[k])), canEnd: (k) => k >= k0.fT * K - 0.5 && inT(cq[k]) && !used[cq[k]] });
        if (!(f.cost < Infinity)) { if (dbg) dbg.dpInf++; continue; }
        const cost = f.cost * (score ? score(k0.E[0], k0.E[1]) : 1);
        fin.push({ ...w, len, cost, z: f.z, g, from: f.from, to: f.to });
      }
    }
    if (why) why.cands = (why.cands || 0) + cand.length;
    return fin.sort((p, q) => p.cost - q.cost);
  }
  // (the cheapest of the finalists that leaves every way already laid as it was: laid on a copy first, and turned away if
  // it lowers or buries another way's floor by more than 2 m)
  // (the cheapest of the finalists that does join and breaks nothing already joined: laid, the stretches found again,
  // `joined(st)` must hold and the main stretch be no smaller than before, or it is taken up again and the next tried)
  // THE WAY FOLLOWS THE LIE OF THE LAND: the straight line only chooses where a way goes; its course is then found as a
  // stream or a weak line in the rock would take it, from its foot to its head (the same two places, on the two stretches):
  // the cheapest walk over the plan's cells within a band round the line, each cell dearer the deeper it lies under the
  // ground over the straight way's floor there (it seeks the lower ground) or the higher over it (it keeps out of the
  // hollows it would have to fill), and dearer or cheaper by the rock's own grain (a seeded noise a hundred metres across,
  // the joints and soft beds a stream finds). The course smoothed a little, its floor worked out again along it.
  function routeWay(w, tight = false, inP = null) {
    const len = w.len, ax = w.A[0], az = w.A[1], dx = w.B[0] - ax, dz = w.B[1] - az, L2 = dx * dx + dz * dz || 1;
    const band = tight ? Math.max(50, 0.12 * len) : Math.max(80, 0.35 * len), i0 = Math.max(1, Math.floor((Math.min(ax, w.B[0]) - band + world / 2) / cell)), i1 = Math.min(n - 2, Math.ceil((Math.max(ax, w.B[0]) + band + world / 2) / cell));
    const j0 = Math.max(1, Math.floor((Math.min(az, w.B[1]) - band + world / 2) / cell)), j1 = Math.min(n - 2, Math.ceil((Math.max(az, w.B[1]) + band + world / 2) / cell));
    const bw = i1 - i0 + 1, bh = j1 - j0 + 1, M = bw * bh, cost = new Float32Array(M), dist = new Float32Array(M).fill(Infinity), prev = new Int32Array(M).fill(-1);
    const zAtT = (t) => { const f = Math.max(0, Math.min(1, t)) * (WAY_N - 1), i = Math.min(WAY_N - 2, Math.floor(f)), u = f - i; return w.prof[i] * (1 - u) + w.prof[i + 1] * u; };
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const x = (i + i0 + 0.5) * cell - world / 2, z = (j + j0 + 0.5) * cell - world / 2, c = (j + j0) * n + i + i0;
      const t = ((x - ax) * dx + (z - az) * dz) / L2, off = Math.abs((x - ax) * dz - (z - az) * dx) / Math.sqrt(L2);
      if (off > band || hh[c] < seaL + 1) { cost[j * bw + i] = Infinity; continue; }
      const zf = zAtT(t), above = Math.max(0, hh[c] - zf), below = Math.max(0, zf - hh[c]);
      // (and well clear of another way: its own cut, or within 40 m of one, is dear)
      const nearEnd = Math.min(Math.hypot(x - ax, z - az), Math.hypot(x - w.B[0], z - w.B[1])) < 60;
      if (used[c] && !nearEnd) { cost[j * bw + i] = Infinity; continue; }
      let near = 0; if (used[c]) near = 40; else for (let oy = -5; oy <= 5 && !near; oy++) for (let ox = -5; ox <= 5; ox++) { const q = c + oy * n + ox; if (q >= 0 && q < N && used[q]) { near = 12; break; } }
      cost[j * bw + i] = near + 1 + (tight ? 2 : 1) * (Math.min(6, above / 12) + Math.min(8, 3 * below / 12)) + 1.1 * (fbm(x / 140, z / 140, seed + 811) + 0.5) + 0.4 * (fbm(x / 45, z / 45, seed + 812) + 0.5); }
    const at = (p) => { const i = Math.floor((p[0] + world / 2) / cell) - i0, j = Math.floor((p[1] + world / 2) / cell) - j0; return i < 0 || j < 0 || i >= bw || j >= bh ? -1 : j * bw + i; };
    const s0 = at(w.A), g0 = at(w.B); if (s0 < 0 || g0 < 0) return null;
    cost[s0] = Math.min(cost[s0], 1); cost[g0] = Math.min(cost[g0], 1);
    // (A* over the band, eight ways; a small heap)
    const hk = [], hv = []; const push = (k, v) => { hk.push(k); hv.push(v); let c = hk.length - 1; while (c > 0) { const q = (c - 1) >> 1; if (hk[q] <= hk[c]) break; [hk[q], hk[c]] = [hk[c], hk[q]]; [hv[q], hv[c]] = [hv[c], hv[q]]; c = q; } };
    const pop = () => { const v = hv[0], lk = hk.pop(), lv = hv.pop(); if (hk.length) { hk[0] = lk; hv[0] = lv; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let q = c; if (l < hk.length && hk[l] < hk[q]) q = l; if (r < hk.length && hk[r] < hk[q]) q = r; if (q === c) break; [hk[q], hk[c]] = [hk[c], hk[q]]; [hv[q], hv[c]] = [hv[c], hv[q]]; c = q; } } return v; };
    const gi = g0 % bw, gj = (g0 / bw) | 0; dist[s0] = 0; push(0, s0);
    while (hk.length) { const c = pop(); if (c === g0) break; const ci = c % bw, cj = (c / bw) | 0, d = dist[c];
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (!ox && !oy) continue; const ii = ci + ox, jj = cj + oy; if (ii < 0 || jj < 0 || ii >= bw || jj >= bh) continue; const q = jj * bw + ii; if (cost[q] === Infinity) continue;
        const nd = d + (ox && oy ? 1.4142 : 1) * 0.5 * (cost[c] + cost[q]); if (nd < dist[q]) { dist[q] = nd; prev[q] = c; push(nd + Math.hypot(ii - gi, jj - gj), q); } } }
    if (prev[g0] < 0) return null;
    let pts = []; for (let c = g0; c >= 0; c = prev[c]) pts.push([(c % bw + i0 + 0.5) * cell - world / 2, (((c / bw) | 0) + j0 + 0.5) * cell - world / 2]);
    pts.reverse(); pts[0] = w.A.slice(); pts[pts.length - 1] = w.B.slice();
    // (smoothed: twice cut at the corners, so the course bends rather than steps from cell to cell)
    for (let r = 0; r < 3; r++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b2 = pts[i + 1]; q.push([0.75 * a[0] + 0.25 * b2[0], 0.75 * a[1] + 0.25 * b2[1]], [0.25 * a[0] + 0.75 * b2[0], 0.25 * a[1] + 0.75 * b2[1]]); } q.push(pts[pts.length - 1]); pts = q; }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    let shelfR = 0; const r = { pts, cum, len: cum[cum.length - 1] }, K = Math.max(4, Math.ceil(r.len / ds)), g = [0, 1, 2, 3, 4].map(() => new Float32Array(K + 1)), offs = [0, -half, half, -half - 40, half + 40];
    for (let k = 0; k <= K; k++) { const t = k / K, p = wayPoint(r, t), p0 = wayPoint(r, Math.max(0, t - 0.5 / K)), p1 = wayPoint(r, Math.min(1, t + 0.5 / K)), dl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nx = -(p1[1] - p0[1]) / dl, nz = (p1[0] - p0[0]) / dl;
      if (cellOf(p[0], p[1]) < 0) return null; for (let f = 0; f < 5; f++) g[f][k] = H(p[0] + nx * offs[f], p[1] + nz * offs[f]);
      // (where it runs on the top it has the top's ground on both sides: a gorge into it, not a shelf along its edge)
      if (inP && inP(cellOf(p[0], p[1]))) { const ql = cellOf(p[0] + nx * offs[3], p[1] + nz * offs[3]), qr = cellOf(p[0] + nx * offs[4], p[1] + nz * offs[4]); if (!(ql >= 0 && inP(ql) && qr >= 0 && inP(qr))) shelfR += r.len / K; } }
    if (shelfR > 80) return null;
    const f = bestFloor(g, r.len / K, tanA, { ...SO, tol: 3 });
    if (!f.z) return null;
    // (its floor kept as before: narrow where cut deep, wider where hardly cut)
    const prof = new Float32Array(WAY_N), wid = new Float32Array(WAY_N), cutAt = new Float32Array(K + 1); let deep = 0, fill = 0;
    for (let k = 0; k <= K; k++) { cutAt[k] = g[0][k] - f.z[k]; deep = Math.max(deep, cutAt[k]); fill = Math.max(fill, -cutAt[k]); }
    for (let i = 0; i < WAY_N; i++) { const q = i / (WAY_N - 1) * K, k = Math.min(K - 1, Math.floor(q)), u = q - k; prof[i] = f.z[k] * (1 - u) + f.z[k + 1] * u;
      let d = -1e9; const rr = Math.ceil(40 / (r.len / K)); for (let j = Math.max(0, k - rr); j <= Math.min(K, k + rr); j++) d = Math.max(d, cutAt[j]);
      const sm = Math.min(1, Math.max(0, (d - 4) / 26)), gorge = sm * sm * (3 - 2 * sm); wid[i] = half * (WAY_OPEN + (1 - WAY_OPEN) * gorge); }
    return { ...w, pts, cum, len: r.len, bend: 0, wig: 0, prof, half: wid, lo: prof[0], hi: prof[WAY_N - 1], deep, fill, routed: true };
  }
  function place(fin, up, joined, inP = null) {
    for (const b of fin.slice(0, 12)) {
      // (if no course the land gives within the wide band meets the slope, one held closer to the line)
      const w0 = makeWay(b, up), w = routeWay(w0, false, up ? inP : null) || routeWay(w0, true, up ? inP : null);
      if (!w) { if (why) why.noRoute = (why.noRoute || 0) + 1; continue; }
      // (rubble heaped higher than most of the climb is a causeway across a valley, not a fallen slope: none)
      if (w.fill > 40 && w.fill > 0.7 * (w.hi - w.lo)) { if (why) why.causeway = (why.causeway || 0) + 1; continue; }
      const keep = [Float32Array.from(px), Uint8Array.from(floor), Uint8Array.from(used)];
      layWay(px, n, world, w, seed, floor, used);
      // (and nothing already joined comes apart: the main stretch no smaller than before, give or take a little)
      // ((the ground the way itself takes up does not count as lost))
      const st2 = stretches(), M0 = st.size[st.comp[mainSeed]] || 0, M1 = st2.size[st2.comp[mainSeed]] || 0, K0 = keep[0];
      let took = 0; for (let c = 0; c < N; c++) if (st.comp[c] === st.comp[mainSeed] && Math.abs(px[c * 4] + px[c * 4 + 1] - K0[c * 4] - K0[c * 4 + 1]) > 1) took++;
      if (joined(st2) && M1 >= M0 - took - 0.01 * M0) { st = st2; return w; }
      if (why && joined(st2)) why.broke = (why.broke || 0) + 1;
      px.set(keep[0]); floor.set(keep[1]); used.set(keep[2]); for (let c = 0; c < N; c++) hh[c] = px[c * 4] + px[c * 4 + 1];
      if (why) why.notJoined = (why.notJoined || 0) + 1;
    }
    st = stretches();
    return null;
  }
  // (rough cost: the floor following the ground as near as the slope lets it, from P's end out (rubble where the ground
  // falls away too fast: a ramp) and from T's end back (cut where it rises too fast: a gorge), and three blends of the
  // two; each with what it misses the ground by at its nearest in P's part and in T's counted as a deep cut there)
  const zP = new Float32Array(4096), zT = new Float32Array(4096), SO = { half, sea: seaL, wall };
  function roughCost(g, L, kP, kT) {
    const s = tanA * ds, g0 = g[0]; let best = Infinity;
    zP[0] = g0[0]; for (let k = 1; k < L; k++) { const p = zP[k - 1]; zP[k] = Math.min(p + s, Math.max(p - s, Math.max(g0[k], seaL + 2))); }
    zT[L - 1] = g0[L - 1]; for (let k = L - 2; k >= 0; k--) { const p = zT[k + 1]; zT[k] = Math.min(p + s, Math.max(p - s, Math.max(g0[k], seaL + 2))); }
    for (const a of [0, 0.25, 0.5, 0.75, 1]) {
      let c = 0, mP = Infinity, mT = Infinity;
      for (let k = 0; k < L && c < best; k++) { const z = a * zP[k] + (1 - a) * zT[k]; c += sectionCost(g, k, z, SO); if (k <= kP) mP = Math.min(mP, Math.abs(z - g0[k])); if (k >= kT) mT = Math.min(mT, Math.abs(z - g0[k])); }
      c += (mP + mT) * (mP + mT) * 2 * half;
      if (c < best) best = c;
    }
    return best * ds;
  }
  // (a chosen line made a way: its floor kept at WAY_N places, narrow where it is cut deep (the gorge), wider where it is
  // hardly cut (a saddle, a fan), A its lower end)
  function makeWay(b0, up) {
    // (trimmed to where it does anything: from a little before the first place its floor leaves the ground to a little after
    // the last, never past where it begins and ends on the two stretches)
    let k0 = b0.from || 0, k1 = b0.to ?? b0.z.length - 1; const step = b0.len / (b0.z.length - 1), G0 = b0.g[0];
    while (k0 < k1 && Math.abs(G0[k0] - b0.z[k0]) < 1.5) k0++;
    while (k1 > k0 && Math.abs(G0[k1] - b0.z[k1]) < 1.5) k1--;
    k0 = Math.max(b0.from || 0, k0 - Math.round(15 / step)); k1 = Math.min(b0.to ?? b0.z.length - 1, k1 + Math.round(15 / step));
    const ta = k0 / (b0.z.length - 1), tb = k1 / (b0.z.length - 1), sub = (t) => wayPoint(b0, ta + (tb - ta) * t);
    // (the trimmed line again as A, B, a bend and a wiggle: the same curve's part, near enough (its middle's offset kept))
    const A = sub(0), B = sub(1), dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    const off = (t) => { const p = sub(t); return (p[0] - (A[0] + dx * t)) * nx + (p[1] - (A[1] + dz * t)) * nz; };
    const o25 = off(0.25), o75 = off(0.75), bend = (o25 + o75) / (2 * Math.sin(Math.PI / 4)), wig = (o25 - o75) / 2;
    const b = { ...b0, A, B, bend, wig, len: l, z: b0.z.slice(k0, k1 + 1), g: b0.g.map((a) => a.slice(k0, k1 + 1)) };
    const K = b.z.length - 1, prof = new Float32Array(WAY_N), wid = new Float32Array(WAY_N), cutAt = new Float32Array(K + 1);
    for (let k = 0; k <= K; k++) cutAt[k] = b.g[0][k] - b.z[k];
    let deep = 0, fill = 0; for (let k = 0; k <= K; k++) { deep = Math.max(deep, cutAt[k]); fill = Math.max(fill, -cutAt[k]); }
    for (let i = 0; i < WAY_N; i++) { const f = i / (WAY_N - 1) * K, k = Math.min(K - 1, Math.floor(f)), u = f - k;
      prof[i] = b.z[k] * (1 - u) + b.z[k + 1] * u;
      // (how deep it is cut here, the most within 40 m either way: the gorge's narrow floor runs on a little past its walls)
      let d = -1e9; const r = Math.ceil(40 / (b.len / K)); for (let j = Math.max(0, k - r); j <= Math.min(K, k + r); j++) d = Math.max(d, cutAt[j]);
      const s = Math.min(1, Math.max(0, (d - 4) / 26)), gorge = s * s * (3 - 2 * s);
      wid[i] = half * (WAY_OPEN + (1 - WAY_OPEN) * gorge); }
    const flip = prof[0] > prof[WAY_N - 1];
    if (flip) { prof.reverse(); wid.reverse(); }
    // (turned end for end, t becomes 1 - t: the same line when the bend's sign turns and the S's stays)
    return { A: flip ? b.B : b.A, B: flip ? b.A : b.B, bend: flip ? -b.bend : b.bend, wig: b.wig, len: b.len, prof, half: wid, lo: prof[0], hi: prof[WAY_N - 1], deep, fill, up, cost: b.cost, wall, bed };
  }

  // 2. EVERY STRETCH OF minHa OR MORE JOINED TO THE MAIN ONE, the biggest first
  // (the main stretch: the biggest of the low ground, not a high top, whatever is joined to it later)
  let lowBig = -1; for (let k = 0; k < st.size.length; k++) if (meanH(st, k) <= thr && (lowBig < 0 || st.size[k] > st.size[lowBig])) lowBig = k;
  if (lowBig < 0) lowBig = st.big;
  const mainSeed = (() => { let best = -1, bd = -1; for (let c = 0; c < N; c++) if (st.comp[c] === lowBig) { const x = c % n, y = (c / n) | 0; let d = 0; while (d < 6 && st.comp[c + d] === lowBig && x + d < n - 1) d++; if (d > bd) { bd = d; best = c; } if (bd >= 6) break; } return best; })();
  const done = new Set();
  const joinAll = (rounds) => { for (let round = 0; round < rounds; round++) {
    const T = st.comp[mainSeed] >= 0 ? st.comp[mainSeed] : st.big;
    // (the stretches big enough, and the highest top (the biggest stretch over the top's height, of 3 ha or more) even
    // when no others are joined: "Way up" alone)
    let topK = -1; for (let k = 0; k < st.size.length; k++) if (k !== T && st.size[k] * cell * cell >= 30000 && meanH(st, k) > thr && (topK < 0 || st.size[k] > st.size[topK])) topK = k;
    // (the high tops first, the biggest first, so their gorges come where the land best gives them; then the low ground)
    const hiK = new Map(); const rankOf = (k) => { if (!hiK.has(k)) hiK.set(k, meanH(st, k) > thr ? 1 : 0); return hiK.get(k) * 1e9 + st.size[k]; };
    let P = -1; for (let k = 0; k < st.size.length; k++) if (k !== T && (st.size[k] >= minCells || k === topK) && !done.has(k + ':' + st.size[k]) && (P < 0 || rankOf(k) > rankOf(P))) P = k;
    if (P < 0) break;
    done.add(P + ':' + st.size[P]);
    const haP = +(st.size[P] * cell * cell / 1e4).toFixed(1), pc = st.comp, pCells = []; for (let c = 0; c < N; c++) if (pc[c] === P && (c % 7) === 0) pCells.push(c);
    // (onto a high top, its head on the top itself: no lower than 8 m under the height most of the top stands at, not on a
    // gentle slope at its foot that the finished land may part from it)
    const isUp = meanH(st, P) > thr; let headOk = null;
    if (isUp) { const hs = pCells.map((c) => hh[c]).sort((a, b) => a - b), hTop = hs[Math.floor(hs.length * 0.6)] ?? -1e9; headOk = (c) => hh[c] >= hTop - 8; }
    const w = place(bestWay((c) => pc[c] === P, (c) => pc[c] === T, null, null, isUp ? WAY_MAXFILL_UP : WAY_MAXFILL, headOk), isUp, (s2) => { const M = s2.comp[mainSeed]; let on = 0; for (const c of pCells) if (s2.comp[c] === M) on++; return on > 0.3 * pCells.length; }, (c) => c >= 0 && pc[c] === P);
    if (!w) { if (why) (why.unjoined = why.unjoined || []).push({ ha: +(st.size[P] * cell * cell / 1e4).toFixed(1), h: Math.round(meanH(st, P)) }); continue; }
    w.ha = haP; ways.push(w);
    if (why) (why.log = why.log || []).push([w.ha, Math.round(w.lo), Math.round(w.hi), +(st.size[st.comp[mainSeed]] * cell * cell / 1e4).toFixed(1)]);
  } };
  joinAll(14);
  // 3. MORE WAYS UP ONTO THE HIGHEST TOP, from other sides: the top (main-stretch cells over the top's height) against
  // the rest of the main stretch, feet at least 110 degrees round the top from every way up already there, a foot on a
  // stretch the first way up did not come down onto costing half
  const T = st.comp[mainSeed] >= 0 ? st.comp[mainSeed] : st.big;
  let tx = 0, tz = 0, tn = 0; for (let c = 0; c < N; c++) if (st.comp[c] === T && hh[c] > thr) { tx += (c % n + 0.5) * cell - world / 2; tz += (Math.floor(c / n) + 0.5) * cell - world / 2; tn++; }
  let topInfo = null;
  if (tn * cell * cell > 30000) {
    tx /= tn; tz /= tn; topInfo = { km2: +(tn * cell * cell / 1e6).toFixed(3), x: Math.round(tx), z: Math.round(tz), height: Math.round(thr) };
    const feet = () => ways.filter((w) => w.hi > thr - 10).map((w) => Math.atan2(w.A[1] - tz, w.A[0] - tx));
    const firstFoot = ways.find((w) => w.hi > thr - 10), fc0 = firstFoot ? cellOf(firstFoot.A[0], firstFoot.A[1]) : -1, firstPiece = fc0 >= 0 ? first.comp[fc0] : -1;
    for (let k = feet().length; k < ups; k++) {
      const F = feet(), ok = (x, z) => { const a = Math.atan2(z - tz, x - tx); return F.every((f) => Math.abs(Math.atan2(Math.sin(a - f), Math.cos(a - f))) > 110 * D2R); };
      const score = (x, z) => { const q = cellOf(x, z); return q >= 0 && firstPiece >= 0 && first.comp[q] >= 0 && first.comp[q] !== firstPiece ? 0.5 : 1; };
      const pc = st.comp, tCells = []; for (let c = 0; c < N; c++) if (pc[c] === T && hh[c] > thr && (c % 7) === 0) tCells.push(c);
      const w = place(bestWay((c) => pc[c] === T && hh[c] > thr, (c) => pc[c] === T && hh[c] < thr - 40, ok, score), true, (s2) => { const M = s2.comp[mainSeed]; let on = 0; for (const c of tCells) if (s2.comp[c] === M) on++; return on > 0.3 * tCells.length; }, (c) => c >= 0 && pc[c] === T && hh[c] > thr);
      if (!w) { if (why) why.noSecondUp = true; break; }
      w.second = true; ways.push(w);
    }
  }
  // (and any stretch a way up cut off from the rest joined again)
  if (topInfo) joinAll(4);
  const sizes = (L) => L.size.map((s) => +(s * cell * cell / 1e4).toFixed(1)).sort((a, b) => b - a);
  return { ways, top: topInfo, pieces: { before: sizes(first).slice(0, 10), after: sizes(st).slice(0, 10), minHa }, land: hh, mask: st.comp, main: st.comp[mainSeed], floor };
}
