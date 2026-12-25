// THE ISLAND AS GROUND: the Real-time Ecosystem Lab's land file (labs/erosion/landfile.js reads it, labs/ecosystem-rt/
// island.js fetches it) turned into pieces of ground the page can draw, in the Erosion Lab's own colours for "Dinosaur
// island" (presets.js, settingsFor('dino-island'): soil, grass, scree, the dark rock's hard and soft beds, sand). Plain
// JavaScript, no three.js (tested headless): it hands back arrays; terrain.js makes meshes of them.
//
// The ground is cut into square pieces (CHUNK cells a side, 64 cells = 250 m). Each piece can be made at every second,
// fourth or eighth cell for far off; a skirt hangs from each piece's edge so two pieces made at different steps never
// show a crack between them. Normals come from the whole land's heights, so the light runs on across the seams.
//   chunkArrays(L, ci, cj, step, look, forest, skirt, maps) -> { pos, nor, col, mix, index, tris }
//   waterArrays(L) -> { pos, index } the rivers and lakes at their own water level (the sea is one big plane)
//     (DINO VIEW 4: .tone, two a corner: how much of its colour is rock, and the rock's broad noise there, rocklook.js; the
//     ground's shader makes that share of the colour as pale or dark as the dials say, terrain.js)
//   forestCount(L) -> Uint16Array trees in each cell (the ground under a wood is darker: far off it wears the wood's colour)
//   treesNear(L, x, z, r, kinds) -> by kind, the trees within r of a point: [x, y, z, size] ...
//   grassSpots(L, x, z, r, every, seed) -> tufts on soil within r: [x, y, z, turn, size, kind 0..2] ...
import { PALE, ROCK, rockField, paleness, shade } from '../erosion/rocklook.js?v=1';
export const CHUNK = 64;
// the Erosion Lab's colours for Dinosaur island (settingsFor('dino-island').colour and .rock), but for the green ground:
// DINO VIEW 2 (the game's maker, 2026-12-21: "darker greens for jungle leaves, and less pale/yellow colors") took the
// island's leaves to about 60 percent of their old strength of colour, and the open grass between and beside the woods,
// left as it was, then stood out as a flat bright lawn; so the soil, grass, scree and a wood's floor are taken the same
// way (strength of colour x 0.55, a little darker and 7 degrees warmer, with the leaves; a wood's floor x 0.62; the plain's olive x 0.8), as
// measured on the screen as the leaves were (rigs/dino-view-2/grassm.py). Before: soil #34501f, grass #3a6a24, scree #3f5a2a, plain #6f7f52,
// forest #22381a. DINO VIEW 3 (his word on the rock: "Yes: a paler grey limestone, checked against the photographs"): the rock
// was the Erosion Lab's (hard #3b3733, soft #2e2b28, stripe #22201e, cap #45413b), which that lab lights two to four times as
// strongly as this one, so here the cliffs came out black (lightness 1 to 6; in the photographs a cliff's lit parts are 45 to
// 62 and its shade 8 to 25). The colours below are what gives the photographs' rock under this lab's light. DINO VIEW 4: they live in
// labs/erosion/rocklook.js now, the one place both labs take the island's rock from.
export const LOOK = { soil: '#3a4328', grass: '#495b34', scree: '#444c32', ...PALE, sand: '#eee0b8', plain: '#6e7a59', band: 14, forest: '#25321f', seabed: '#6d6a52', sea: '#1f5a74' };
const rgb = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const lin = (c) => c.map((v) => Math.pow(v, 2.2));   // (vertex colours are in the working, linear colour space)
export function looks(look = LOOK) { const o = {}; for (const k in look) o[k] = typeof look[k] === 'string' ? lin(rgb(look[k])) : look[k]; return o; }
const hash2 = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
// a smooth noise over cells (for broad patches of colour)
function vnoise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = (t) => t * t * (3 - 2 * t); return (hash2(i, j) * (1 - s(u)) + hash2(i + 1, j) * s(u)) * (1 - s(v)) + (hash2(i, j + 1) * (1 - s(u)) + hash2(i + 1, j + 1) * s(u)) * s(v); }

export function forestCount(L) {
  const n = L.n, c = new Uint16Array(n * n), T = L.trees, half = L.world / 2;
  if (T) for (let t = 0; t < T.length; t += 6) { const i = Math.floor((T[t] + half) / L.cell), j = Math.floor((T[t + 1] + half) / L.cell); if (i >= 0 && j >= 0 && i < n && j < n && T[t + 3] > 2.5) c[j * n + i]++; }
  return c;
}
// THE GROUND'S COLOUR at a cell (linear RGB into out[o..o+2]): by its kind (sea, sand, soil, rock, cliff, river, lake),
// greener near fresh water, darker under a wood, the rock in its beds as the Erosion Lab bands it
// (the trees over the cells within ROCK_WOOD of a cell, the nearer counting more: a bell, so no cell's edge shows)
// (BARE: the slopes, in degrees, between which a wooded rock slope goes over to a bare face)
const BARE = [62, 80], ROCK_WOOD = 3, WOOD_W = []; for (let b = -ROCK_WOOD; b <= ROCK_WOOD; b++) for (let a = -ROCK_WOOD; a <= ROCK_WOOD; a++) WOOD_W.push(a, b, Math.exp(-(a * a + b * b) / 5));
// (a flat list walked by number: by triples taken apart it was five times as slow, or not, by what else was in this file)
function woodRound(forest, n, i, j) { let s = 0; for (let o = 0; o < WOOD_W.length; o += 3) { const p = i + WOOD_W[o], q = j + WOOD_W[o + 1]; if (p >= 0 && q >= 0 && p < n && q < n) s += WOOD_W[o + 2] * forest[q * n + p]; } return s; }
// (returns how much of the colour, by its light, is bare rock's: 0 none .. 1 all)
const light = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
export function cellColour(L, k, C, forest, out, o) {
  const n = L.n, i = k % n, j = (k / n) | 0, kind = L.kind[k], h = L.height[k], sl = L.slope[k];
  const r = hash2(i, j), big = vnoise(i / 22, j / 22), mid = vnoise(i / 6 + 40, j / 6 + 40);
  let a, bare = 0;
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const rock = () => { const z = h / C.band, f = z - Math.floor(z), bed = Math.floor(z) % 2 === 0 ? C.hard : C.soft; let c = mix(bed, C.cap, 0.25 * big); if (f < 0.12) c = mix(c, C.stripe, 0.6); return c; };
  // (the sea floor goes over to the sea's own colour with depth, so the shallows show and the deep water is one colour)
  if (kind === 0) a = mix(mix(C.seabed, C.sand, Math.max(0, Math.min(1, (h + 6) / 6)) * 0.6), C.sea, Math.max(0, Math.min(1, (-h - 3) / 17)));
  else if (kind === 1) a = C.sand;
  else if (kind === 3 || kind === 4) { a = rock(); bare = light(a); if (kind === 3 && sl < 40) { const t = 0.45 + 0.3 * mid; a = mix(a, C.scree, t); bare *= 1 - t; } }
  else {
    // soil: grass on the wet ground near water, the plain's olive higher and drier, scree on the steeper
    const dr = L.drink ? L.drink[k] : 65535, wet = dr === 65535 ? 0 : Math.max(0, 1 - dr / 250);
    a = mix(C.soil, C.grass, Math.min(1, wet * 0.9 + 0.35 * big));
    if (h > 160) a = mix(a, C.plain, Math.min(0.6, (h - 160) / 200));
    if (sl > 18) a = mix(a, C.scree, Math.min(0.7, (sl - 18) / 20));
    if (kind === 5 || kind === 6) a = [a[0] * 0.55, a[1] * 0.6, a[2] * 0.55];
  }
  let f = forest ? Math.min(1, forest[k] / 3) : 0;
  // (DINO VIEW 3: a wooded rock slope is no bare face. The rock is pale limestone now, and between the trees of a wooded
  // slope it would shine through as bare as a cliff's; there it wears the wood's floor, by how thick the trees
  // stand over the cells round it, and less the steeper it is, gradually: a face as steep as a wall is bare limestone)
  if (forest && (kind === 3 || kind === 4)) { const u = Math.max(0, Math.min(1, (sl - BARE[0]) / (BARE[1] - BARE[0]))); f = Math.min(1, woodRound(forest, n, i, j) / 5) * 1.1 * (1 - 0.9 * u * u * (3 - 2 * u)); }
  if (f > 0 && kind !== 0) { const t = Math.min(1, f) * 0.75; a = mix(a, C.forest, t); bare *= 1 - t; }
  const sh = 1 + (r - 0.5) * 0.1 + (mid - 0.5) * 0.12;
  out[o] = a[0] * sh; out[o + 1] = a[1] * sh; out[o + 2] = a[2] * sh;
  return bare / light(a);
}
// what a ground colour (linear) with that share of rock in it is multiplied by where the broad noise is u: terrain.js's shader does the
// same sum; here for the mirror's picture of the island (waterland.js topMap) and the tests
export function rockTone(share, u, { tone, vary } = ROCK) { return shade(paleness(u, tone, vary)).map((v) => 1 - share * (1 - Math.pow(v, 2.2))); }
// (a land's noise, made once)
const NOISES = new WeakMap();
export function noiseOf(L) { let f = NOISES.get(L); if (!f) NOISES.set(L, f = rockField(L.header && L.header.seed != null ? L.header.seed : 7)); return f; }
// THE GROUND'S KINDS for its texture (DINO GROUND 1): at each cell how much of it is sand, stony ground (scree, rock, the
// cliffs: the shader tells a face from a ledge by its slope), wet mud and pebbles at a river's or a lake's edge, and a
// wood's floor; what is left is the soil's grass and earth. Corners blend these across the triangles and the shader breaks
// every edge by the tiles' own heights and a noise, so no edge follows the 4 m cells.
//   groundMaps(L, forest) -> { bank, wood } (Uint8Array a cell, 0..255): how near fresh water (a river or lake cell 255,
//   its neighbours less out to BANK cells), and how thick the wood round a cell (its trees within WOOD cells, smoothed)
//   groundMix(L, k, maps, out, o) -> out[o..o+3] = [sand, stone, wet, wood] each 0..1, their sum at most 1
export const BANK = 1, WOOD = 2, FLOOR_TO = [52, 68];
export function groundMaps(L, forest) {
  const n = L.n, K = L.kind, bank = new Uint8Array(n * n), wood = new Uint8Array(n * n);
  // (the banks: each cell's distance in cells to the nearest river or lake cell, by two sweeps, out to BANK)
  const d = new Float32Array(n * n).fill(99);
  for (let k = 0; k < n * n; k++) if (K[k] === 5 || K[k] === 6) d[k] = 0;
  const D = Math.SQRT2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; let v = d[k]; if (i > 0) v = Math.min(v, d[k - 1] + 1); if (j > 0) { v = Math.min(v, d[k - n] + 1); if (i > 0) v = Math.min(v, d[k - n - 1] + D); if (i < n - 1) v = Math.min(v, d[k - n + 1] + D); } d[k] = v; }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; let v = d[k]; if (i < n - 1) v = Math.min(v, d[k + 1] + 1); if (j < n - 1) { v = Math.min(v, d[k + n] + 1); if (i < n - 1) v = Math.min(v, d[k + n + 1] + D); if (i > 0) v = Math.min(v, d[k + n - 1] + D); } d[k] = v; }
  for (let k = 0; k < n * n; k++) bank[k] = Math.round(255 * Math.max(0, 1 - d[k] / (BANK + 1)));
  // (the wood: trees in the square round the cell, by two box sums; a cell with three trees round it counts as deep in the wood)
  if (forest) {
    const r = WOOD, row = new Uint16Array(n * n);
    for (let j = 0; j < n; j++) { let s = 0; for (let i = -r; i < n; i++) { if (i + r < n) s += forest[j * n + i + r]; if (i - r - 1 >= 0) s -= forest[j * n + i - r - 1]; if (i >= 0) row[j * n + i] = s; } }
    for (let i = 0; i < n; i++) { let s = 0; for (let j = -r; j < n; j++) { if (j + r < n) s += row[(j + r) * n + i]; if (j - r - 1 >= 0) s -= row[(j - r - 1) * n + i]; if (j >= 0) wood[j * n + i] = Math.min(255, Math.round(255 * s / 3)); } }
  }
  return { bank, wood };
}
export function groundMix(L, k, maps, out, o) {
  const kind = L.kind[k], sl = L.slope[k];
  let sand = 0, stone = 0, wet = 0, wood = 0;
  if (kind === 0 || kind === 1) sand = 1;                               // (the beaches, and the sea floor: sand, fading with depth in the shader)
  else if (kind === 4) stone = 1;                                      // (cliff: rock, its faces in beds)
  else if (kind === 3) {
    // (rock that can be walked: land.js colours it half scree's green below 40 degrees, so it is grass with stones through
    // it, more stones the steeper, all stones from 40 degrees)
    stone = sl >= 40 ? 1 : 0.4 + 0.6 * Math.max(0, (sl - 20) / 20);
  }
  else {
    // (soil: stony as it steepens, as land.js colours it with scree; mud by the water; leaf litter in a wood)
    stone = sl > 18 ? Math.min(0.55, (sl - 18) / 30) : 0;
    wet = maps ? maps.bank[k] / 255 : (kind === 5 || kind === 6 ? 1 : 0);
    if (kind === 5 || kind === 6) wet = 1;
    wood = maps ? maps.wood[k] / 255 : 0;
    const rest = 1 - stone; wet = Math.min(wet, rest); wood = Math.min(wood, rest - wet);
  }
  // (DINO PLANTS 1: rock and steep ground under a wood has the wood's floor over it, litter and earth caught between the
  // roots, less the steeper, none on a bare face)
  if ((kind === 3 || kind === 4) && maps) { const u = Math.max(0, Math.min(1, (sl - FLOOR_TO[0]) / (FLOOR_TO[1] - FLOOR_TO[0]))); wood = 0.9 * maps.wood[k] / 255 * (1 - u * u * (3 - 2 * u)); stone *= 1 - wood; }
  out[o] = sand; out[o + 1] = stone; out[o + 2] = wet; out[o + 3] = wood;
}
// one piece of ground: cells [ci*CHUNK .. (ci+1)*CHUNK] each `step` cells (its last row shared with the next piece),
// its heights, normals (from the whole land, so seams light alike), colours, triangles, and a skirt round it
// (DINO GROUND 1: with `maps`, also each corner's kinds for the texture, `mix`, four a corner)
export function chunkArrays(L, ci, cj, step, C, forest = null, skirt = true, maps = undefined) {
  const n = L.n, cell = L.cell, half = L.world / 2, H = L.height;
  const i0 = ci * CHUNK, j0 = cj * CHUNK, i1 = Math.min(n - 1, i0 + CHUNK), j1 = Math.min(n - 1, j0 + CHUNK);
  const is = [], js = [];
  for (let i = i0; i < i1; i += step) is.push(i); is.push(i1);
  for (let j = j0; j < j1; j += step) js.push(j); js.push(j1);
  const ni = is.length, nj = js.length, grid = ni * nj, rim = skirt ? 2 * (ni + nj) - 4 : 0, V = grid + rim;
  const pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), col = new Float32Array(V * 3), tone = new Float32Array(V * 2), noise = noiseOf(L), mix = maps !== undefined ? new Float32Array(V * 4) : null, idx = [];
  const hAt = (i, j) => H[Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i))];
  for (let b = 0; b < nj; b++) for (let a = 0; a < ni; a++) {
    const i = is[a], j = js[b], k = j * n + i, v = b * ni + a;
    // (a coarse piece never dips into a river bed: a corner on water stands at the water's level, so the fine water surface
    // drawn over every bed never shows through in bands where the coarse ground cuts below it)
    const wl = step > 1 && L.water ? L.water[k] : NaN;
    pos[v * 3] = (i + 0.5) * cell - half; pos[v * 3 + 1] = wl > H[k] ? wl : H[k]; pos[v * 3 + 2] = (j + 0.5) * cell - half;
    const s = Math.max(1, step), gx = (hAt(i + s, j) - hAt(i - s, j)) / (2 * s * cell), gz = (hAt(i, j + s) - hAt(i, j - s)) / (2 * s * cell), l = Math.hypot(gx, 1, gz);
    nor[v * 3] = -gx / l; nor[v * 3 + 1] = 1 / l; nor[v * 3 + 2] = -gz / l;
    tone[v * 2] = cellColour(L, k, C, forest, col, v * 3); tone[v * 2 + 1] = noise(pos[v * 3], pos[v * 3 + 2], H[k]);
    if (mix) groundMix(L, k, maps, mix, v * 4);
  }
  for (let b = 0; b < nj - 1; b++) for (let a = 0; a < ni - 1; a++) {
    const v = b * ni + a;
    // (each square split along the diagonal that follows the ground better)
    const h00 = pos[v * 3 + 1], h11 = pos[(v + ni + 1) * 3 + 1], h10 = pos[(v + 1) * 3 + 1], h01 = pos[(v + ni) * 3 + 1];
    if (Math.abs(h00 - h11) < Math.abs(h10 - h01)) idx.push(v, v + ni, v + ni + 1, v, v + ni + 1, v + 1);
    else idx.push(v, v + ni, v + 1, v + 1, v + ni, v + ni + 1);
  }
  if (skirt) {
    // (the rim of the piece, in order round it, and a copy of it hanging below: a wall nobody sees unless a neighbour
    // made at another step leaves a crack, which it then fills)
    const ring = ringOf(ni, nj);
    const drop = Math.max(2, step * cell * 0.9);
    ring.forEach((v, r) => { const w = grid + r; pos[w * 3] = pos[v * 3]; pos[w * 3 + 1] = pos[v * 3 + 1] - drop; pos[w * 3 + 2] = pos[v * 3 + 2]; for (let q = 0; q < 3; q++) { nor[w * 3 + q] = nor[v * 3 + q]; col[w * 3 + q] = col[v * 3 + q] * 0.8; } tone[w * 2] = tone[v * 2]; tone[w * 2 + 1] = tone[v * 2 + 1]; if (mix) for (let q = 0; q < 4; q++) mix[w * 4 + q] = mix[v * 4 + q]; });
    for (let r = 0; r < ring.length; r++) { const a = ring[r], b = ring[(r + 1) % ring.length], a2 = grid + r, b2 = grid + (r + 1) % ring.length; idx.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2); }
  }
  let lo = Infinity, hi = -Infinity; for (let v = 0; v < grid; v++) { const y = pos[v * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
  return { pos, nor, col, tone, mix, index: V > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), tris: idx.length / 3, lo, hi, centre: [((i0 + i1) / 2 + 0.5) * cell - half, (lo + hi) / 2, ((j0 + j1) / 2 + 0.5) * cell - half], radius: Math.hypot((i1 - i0) * cell, (j1 - j0) * cell, hi - lo) / 2,
    flat: Math.hypot((i1 - i0) * cell, (j1 - j0) * cell) / 2, is, js, ni, nj, grid, ring: skirt ? ringOf(ni, nj) : null, drop: Math.max(2, step * cell * 0.9) };
}
const ringOf = (ni, nj) => { const ring = []; for (let a = 0; a < ni; a++) ring.push(a); for (let b = 1; b < nj; b++) ring.push(b * ni + ni - 1); for (let a = ni - 2; a >= 0; a--) ring.push((nj - 1) * ni + a); for (let b = nj - 2; b >= 1; b--) ring.push(b * ni); return ring; };
// THE DRAWN GROUND'S HEIGHT at a spot in a piece made already (its corners' cells `is` and `js`, its corners and triangles as they
// are drawn: the streams' turned squares and the shores' sunk corners too): NaN where the piece has none
export function heightIn(p, L, x, z) {
  const half = L.world / 2, fx = (x + half) / L.cell - 0.5, fz = (z + half) / L.cell - 0.5, { is, js, pos, index } = p, ni = is.length, nj = js.length;
  if (!(fx >= is[0] && fx <= is[ni - 1] && fz >= js[0] && fz <= js[nj - 1])) return NaN;
  const st = is.length > 1 ? is[1] - is[0] : 1, a = Math.min(ni - 2, Math.floor((fx - is[0]) / st)), b = Math.min(nj - 2, Math.floor((fz - js[0]) / st)), o = 6 * (b * (ni - 1) + a);
  let best = NaN, least = -Infinity;
  for (let t = 0; t < 2; t++) {
    const A = index[o + t * 3] * 3, B = index[o + t * 3 + 1] * 3, C = index[o + t * 3 + 2] * 3, x1 = pos[A], z1 = pos[A + 2], d = (pos[B] - x1) * (pos[C + 2] - z1) - (pos[C] - x1) * (pos[B + 2] - z1);
    const u = ((x - x1) * (pos[C + 2] - z1) - (pos[C] - x1) * (z - z1)) / d, v = ((pos[B] - x1) * (z - z1) - (x - x1) * (pos[B + 2] - z1)) / d, w = Math.min(u, v, 1 - u - v);
    if (w > least) { least = w; best = pos[A + 1] * (1 - u - v) + pos[B + 1] * u + pos[C + 1] * v; }
  }
  return best;
}
// everything a piece shows at a spot (chunkArrays' own arrays): its height, normal, colour, rock's tone and ground kinds, read off the
// triangle it lies in, for a finer piece laid into it (terrain.js, a clearing's round)
export function lookIn(a, L, x, z) {
  const f = { ni: 1, nj: 1, is: [0], js: [0] }, half = L.world / 2, fx = Math.max(a.is[0], Math.min(a.is[a.ni - 1], (x + half) / L.cell - 0.5)), fz = Math.max(a.js[0], Math.min(a.js[a.nj - 1], (z + half) / L.cell - 0.5));
  f.is = [fx]; f.js = [fz]; f.pos = new Float32Array(3); f.mix = a.mix; f.ring = null; return morphArrays(f, a);
}
// the ground's steps by distance (m from the eye to a piece's nearest point), for each quality (terrain.js)
export const GROUND_STEPS = { potato: [[220, 2], [700, 4], [1e9, 8]], normal: [[260, 1], [700, 2], [1600, 4], [1e9, 8]], gaming: [[420, 1], [1000, 2], [2200, 4], [1e9, 8]] };
// GROUND THAT NEVER CHANGES IN A BLOCK (DINO VIEW 1): a piece of ground made at one step is drawn, further off, as the next
// coarser step would draw it, smoothly by each corner's own distance from the eye, so when the whole piece changes over
// to the coarser step (or back) nothing on the screen moves. morphArrays(fine, coarse) gives each corner of the fine piece
// (and its skirt) what the coarse piece shows at that very point: its height, normal, colour and ground kinds, read off
// the coarse triangle it lies in (split along the same diagonal the coarse piece is). Both from chunkArrays (same piece).
//   -> { y: Float32Array, nor: Float32Array (3 a corner), col (3), tone (2), mix (4, or null) }
export function morphArrays(f, c) {
  const V = f.pos.length / 3, y = new Float32Array(V), nor = new Float32Array(V * 3), col = new Float32Array(V * 3), tone = new Float32Array(V * 2), mix = f.mix && c.mix ? new Float32Array(V * 4) : null;
  const ci = c.is, cj = c.js, cn = c.ni;
  const cellOf = (list, v) => { let a = 0; while (a < list.length - 2 && list[a + 1] <= v) a++; return a; };
  const w = [0, 0, 0], q = [0, 0, 0];
  const put = (o, k) => {          // (corner o of the fine grid: the coarse triangle's corners q, by weights w)
    y[o] = c.pos[q[0] * 3 + 1] * w[0] + c.pos[q[1] * 3 + 1] * w[1] + c.pos[q[2] * 3 + 1] * w[2];
    for (let d = 0; d < 3; d++) { nor[o * 3 + d] = c.nor[q[0] * 3 + d] * w[0] + c.nor[q[1] * 3 + d] * w[1] + c.nor[q[2] * 3 + d] * w[2]; col[o * 3 + d] = c.col[q[0] * 3 + d] * w[0] + c.col[q[1] * 3 + d] * w[1] + c.col[q[2] * 3 + d] * w[2]; }
    for (let d = 0; d < 2; d++) tone[o * 2 + d] = c.tone[q[0] * 2 + d] * w[0] + c.tone[q[1] * 2 + d] * w[1] + c.tone[q[2] * 2 + d] * w[2];
    if (mix) for (let d = 0; d < 4; d++) mix[o * 4 + d] = c.mix[q[0] * 4 + d] * w[0] + c.mix[q[1] * 4 + d] * w[1] + c.mix[q[2] * 4 + d] * w[2];
  };
  for (let b = 0; b < f.nj; b++) for (let a = 0; a < f.ni; a++) {
    const i = f.is[a], j = f.js[b], A = cellOf(ci, i), B = cellOf(cj, j), u = (i - ci[A]) / (ci[A + 1] - ci[A]), v = (j - cj[B]) / (cj[B + 1] - cj[B]);
    const v00 = B * cn + A, v10 = v00 + 1, v01 = v00 + cn, v11 = v01 + 1, h = (k) => c.pos[k * 3 + 1];
    if (Math.abs(h(v00) - h(v11)) < Math.abs(h(v10) - h(v01))) {          // (the diagonal from corner 00 to 11, as chunkArrays splits it)
      if (v >= u) { q[0] = v00; q[1] = v01; q[2] = v11; w[0] = 1 - v; w[1] = v - u; w[2] = u; } else { q[0] = v00; q[1] = v10; q[2] = v11; w[0] = 1 - u; w[1] = u - v; w[2] = v; }
    } else if (u + v <= 1) { q[0] = v00; q[1] = v10; q[2] = v01; w[0] = 1 - u - v; w[1] = u; w[2] = v; }
    else { q[0] = v11; q[1] = v10; q[2] = v01; w[0] = u + v - 1; w[1] = 1 - v; w[2] = 1 - u; }
    put(b * f.ni + a);
  }
  // (the skirt hangs from its rim corner, as far below the coarse surface as the fine skirt hangs below the fine)
  if (f.ring) f.ring.forEach((o, r) => { const s = f.grid + r; y[s] = y[o] - f.drop; for (let d = 0; d < 3; d++) { nor[s * 3 + d] = nor[o * 3 + d]; col[s * 3 + d] = col[o * 3 + d] * 0.8; } tone[s * 2] = tone[o * 2]; tone[s * 2 + 1] = tone[o * 2 + 1]; if (mix) for (let d = 0; d < 4; d++) mix[s * 4 + d] = mix[o * 4 + d]; });
  return { y, nor, col, tone, mix };
}
// where a piece at a step goes over to the coarser one's look, by a corner's distance from the eye (metres along the
// ground): [from, to]. steps: [[distance, step], ...]; terrain.js picks a piece's step by its middle's distance less 0.75
// of its radius R; flat: the piece's flat half-width (middle to corner). Every corner is fully at the coarser look before
// the piece can change over to the coarser step (to: the nearest a corner can be then), and none has begun to change while
// the piece could still have just come from the finer step (from: the furthest a corner can be then). The coarsest step
// never changes: null.
export function morphBand(steps, step, R, flat) {
  const k = steps.findIndex((s) => s[1] === step); if (k < 0 || k === steps.length - 1) return null;
  const to = steps[k][0] + 0.75 * R - flat - 8, from = k > 0 ? steps[k - 1][0] + 0.75 * R + flat + 8 : to * 0.55;   // (8 m spare: the eye moves between frames)
  return from < to ? [from, to] : null;
}
// the rivers and lakes: one surface over every water cell at its water's level (the corners shared, each the mean of
// the water cells round it, so a river runs down smoothly instead of in steps)
export function waterArrays(L) {
  const n = L.n, cell = L.cell, half = L.world / 2, W = L.water, K = L.kind;
  const isW = (k) => (K[k] === 5 || K[k] === 6) && isFinite(W[k]);
  // (each water cell at its own level, and one cell more round it at its neighbours' level: the surface runs on under the
  // bank, and the bank's own slope cuts the shore, smooth, where the two meet, instead of the cells' stair steps)
  const lv = new Float32Array(n * n).fill(NaN);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i; if (isW(k)) { lv[k] = W[k]; continue; }
    let s = 0, m = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue; const q = b * n + a; if (isW(q)) { s += W[q]; m++; } }
    if (m) lv[k] = s / m;
  }
  // (the sheet's corners at the cells' middles, as the ground's are, so the two meet in a smooth shore: a water cell's
  // corner at its water's level, a bank cell's a hand under its neighbours' water: the banks stand about 0.7 m over the
  // water, so the shore falls about half way to the bank's middle, where the ground itself crosses the water)
  const at = new Int32Array(n * n).fill(-1), pos = [], idx = [];
  const vert = (i, j) => { const k = j * n + i; if (at[k] < 0) { at[k] = pos.length / 3; pos.push((i + 0.5) * cell - half, isW(k) ? W[k] : lv[k] - 0.15, (j + 0.5) * cell - half); } return at[k]; };
  let cells = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (isW(j * n + i)) cells++;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const k = j * n + i, q = [k, k + 1, k + n, k + n + 1];
    if (!q.every((c) => isFinite(lv[c])) || !q.some((c) => isW(c))) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  return { pos: new Float32Array(pos), index: new Uint32Array(idx), tris: idx.length / 3, cells };
}
// the land file's trees within r of (x, z), by kind: { kind: [x, y, z, height, ...] } (heights in metres)
export function treesNear(L, x, z, r, out = {}) {
  const T = L.trees, kinds = L.header.treeKinds, r2 = r * r;
  for (const k of kinds) (out[k] = out[k] || []).length = 0;
  if (!T) return out;
  for (let t = 0; t < T.length; t += 6) { const dx = T[t] - x, dz = T[t + 1] - z; if (dx * dx + dz * dz > r2) continue; out[kinds[T[t + 5]]].push(T[t], T[t + 2], T[t + 1], T[t + 3]); }
  return out;
}
// grass tufts on soil within r of (x, z), one tried every `every` metres (jittered, steady for a place: the same tufts
// come back when the camera returns), none on sand, rock, cliff, water or the steep: [x, y, z, turn, size, kind] ...
export function grassSpots(L, x, z, r, every = 1.6, kinds = 3) {
  const C = L.clearing || null, out = [], i0 = Math.floor((x - r) / every), i1 = Math.ceil((x + r) / every), j0 = Math.floor((z - r) / every), j1 = Math.ceil((z + r) / every), r2 = r * r;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const h1 = hash2(i, j), h2 = hash2(i + 71, j - 13), px = (i + h1) * every, pz = (j + h2) * every, dx = px - x, dz = pz - z;
    if (dx * dx + dz * dz > r2 || (C && !C.plantAt(px, pz))) continue;
    const k = L.cellAt(px, pz); if (k < 0 || L.kind[k] !== 2 || L.slope[k] > 32) continue;
    // (thick on the wet green floors, thinner up the dry slopes, in patches)
    const dr = L.drink ? L.drink[k] : 0, wet = dr === 65535 ? 0.2 : Math.max(0.25, 1 - dr / 400), patch = vnoise(px / 9, pz / 9);
    if (hash2(i - 5, j + 9) > wet * (0.45 + 0.75 * patch)) continue;
    const h3 = hash2(i + 3, j + 7);
    out.push(px, L.heightAt(px, pz), pz, h3 * 6.283, 0.7 + 0.6 * hash2(i - 2, j + 2), Math.floor(hash2(i + 9, j - 4) * kinds));
  }
  return out;
}
