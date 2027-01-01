// THE JUNGLE (DINO PLANTS 1): which plant is DRAWN at each of the land file's trees, and what grows between them. Plain
// JavaScript, no three.js (tested headless); plants.js draws what this hands back.
//
// The game's maker, 2026-12-21: "It seems like it could use some more palms, ferns, long grasses, and other jungle plants";
// of the trees on the cliffs he picked "Ferns and shrubs on the ledges instead of trees"; of the ground between the trees, "A
// forest floor of dark green litter and low plants, and ferns or shrubs where the canopy opens"; and of a closed canopy: "I
// think we needs areas with grasses and bushes so that we can see the dinosaurs."
//
// THE LAND FILE IS NOT CHANGED: the animals walk, hide and feed by its trees (labs/ecosystem-rt), and this never writes to
// it. So:
//   - on ground an animal can walk (WALK degrees or less) every trunk the land has is still a trunk, at the same spot;
//   - nothing taller than LOW metres is ever added where the land has no wood.
// THE RULE, by place (each a share that slides from one to the next, never a line):
//   near the sea and low down    coconut palms among the broadleaf trees
//   wet valleys (near a river or a lake, or in a hollow): tree ferns, bananas, and bamboo where no animal walks
//   everywhere else in the woods broadleaf jungle trees: tall slim-trunked trees (three sorts, one with ivy up it) over round crowns,
//                                a spreading fig here and there
//   over TREE_TO degrees, or a rim with the ground gone beside it: no tree; fig bushes, cycads and ferns, fewer and smaller
//                                the steeper it is, none on a wall
//   between the trees of a wood  ferns, elephant ears, low fig bushes
//   berry bushes (slice 2)       in ones, twos and threes all through the lowland woods, and close to each place a pad may be cut (BERRY below)
//   open grass                   clumps of long grass and a few low bushes, in patches, none over LOW metres
// Every plant stands on the ground as it is drawn (the land file's own tree heights are a cell's, up to 5 m off the ground on
// a steep slope: that is what hung in the air), its foot let into the slope.


import { drain } from './steps.js?v=2';
import { inStone } from './rock.js?v=4';
import { LANDING } from './clearing.js?v=2';
export const WALK = 42;            // (degrees: the steepest a small animal walks, labs/ecosystem-rt/world.js canWalk)
export const TREE_FROM = 47, TREE_TO = 54;         // (degrees: trees thin out from the first and none stands on ground steeper than the second; the land file calls 50 a cliff)
export const DROWNED = 0.35;       // (metres: a plant whose foot is deeper than this under fresh water is not drawn)
export const LOW = 1.1;            // (metres: the tallest thing added in the open)
export const KINDS = ['fig', 'crown', 'tall', 'tallDark', 'tallIvy', 'palm', 'palmTall', 'treeFern', 'banana', 'bamboo', 'figBush', 'cycad', 'horsetail', 'groundFern', 'elephantEar', 'longGrass', 'berry', 'berryBare'];
// how thick each stands at a walker's height, as a share of its own height: half its trunk (kinds.js and the library's recipes: r0 over
// height), or for one of many stems half its clump (a person walks round these: island.js near)
export const TRUNK_SHARE = { fig: 0.055, crown: 0.045, tall: 0.02, tallDark: 0.017, tallIvy: 0.024, palm: 0.025, palmTall: 0.018, treeFern: 0.045, banana: 0.06, bamboo: 0.1, horsetail: 0.1 };
export const TREES = ['fig', 'crown', 'tall', 'tallDark', 'tallIvy', 'palm', 'palmTall', 'treeFern', 'banana', 'bamboo', 'horsetail'];          // (those with a trunk or stems an animal walks round)
// how far the foot of a plant 1 m tall reaches from its middle (so on a slope it is let in by that much)
const FOOT = { fig: 0.085, crown: 0.07, tall: 0.05, tallDark: 0.05, tallIvy: 0.05, palm: 0.04, palmTall: 0.03, treeFern: 0.05, banana: 0.1, bamboo: 0.12, figBush: 0.09, cycad: 0.1, horsetail: 0.12, groundFern: 0.05, elephantEar: 0.1, longGrass: 0.3, berry: 0.09, berryBare: 0.09 };
// (how far a plant h metres tall is let into ground that slopes so many degrees)
export const footIn = (kind, h, slope) => Math.min(FOOT[kind] * h * Math.tan(Math.min(70, slope) * Math.PI / 180), (kind === 'figBush' ? (slope > WALK ? 0.28 : 0.12) : 0.16) * h);

const frac = (v) => v - Math.floor(v);
// (0..1 for a place and a purpose, by whole numbers: the same on every machine, and quick over a million places)
function rnd(x, z, k) { let h = Math.imul(Math.floor(x * 64), 374761393) ^ Math.imul(Math.floor(z * 64), 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function vnoise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = ease(0, 1, x - i), v = ease(0, 1, y - j), h = (a, b) => rnd(a, b, 3); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }

// THE BERRY BUSHES (Mathozoic Island, slice 2; the game's maker: "I like the idea of being able to farm berries or something that they like").
// A thicket of one to three in each square of `every` metres of the lowland woods (under `high` metres, on ground a person walks up easily, clear
// of the trunks) that has a fit spot; and round each of the island's landing places (clearing.js LANDING) `close` thickets between `from` and `to`
// metres off, with no water and no steep ground on the straight way there, so berries are always within a minute's walk. Each bush's number is its
// square's or its landing place's, never its place in a list, so it is the same on every load, at every quality and whatever clearing is cut
export const BERRY = { every: 34, high: 90, steep: 24, apart: 1.7, tall: [1.25, 1.7], close: 5, from: 24, to: 75, tries: 160 };
// (which places have theirs: the first three always; one of the others only when a clearing is cut there, so the island with nothing on it is the one it has always been)
const berried = (L) => LANDING.map((p, i) => (i < 3 || (L.clearing && Math.hypot(p.x - L.clearing.x, p.z - L.clearing.z) < 1) ? p : null));
export function berrySpots(L, at, near, round = berried(L)) {
  const B = BERRY, half = L.world / 2, n = L.n, T = L.trees || [], SQ = 8, m = Math.ceil(L.world / B.every), out = [], has = new Map(), key = (x, z) => Math.floor((z + half) / SQ) * 4096 + Math.floor((x + half) / SQ);
  const each = (M, x, z, f) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const l = M.get(key(x + a * SQ, z + b * SQ)); if (l) for (const q of l) if (f(q)) return true; } return false; }, trunks = new Map(), add = (M, x, z, q) => { const k = key(x, z); if (!M.has(k)) M.set(k, []); M.get(k).push(q); };
  for (let t = 0; t < T.length; t += 6) if (T[t + 4] >= 0.02 && T[t + 3] > 2.5) add(trunks, T[t], T[t + 1], [T[t], T[t + 1], T[t + 4]]);
  // (`wild`: only where the land has trees round the spot; by a landing place open grass will do too)
  const fit = (x, z, wild) => { const k = L.cellAt(x, z); if (k < 0 || L.kind[k] !== 2 || L.slope[k] > B.steep + 6 || (wild && (near[k] < 1 || near[k] > 12)) || inStone(L, x, z)) return null; const p = at(x, z); if (L.heightAt(x, z) < L.sea + 1.2 || p.slope > B.steep) return null;          // (the land's own height, the same at every quality)
    for (const d of [-1, 1, -n, n]) if (L.kind[k + d] > 4 || L.kind[k + d] === 0) return null; if (each(trunks, x, z, (q) => Math.hypot(q[0] - x, q[1] - z) < 1.5 + q[2]) || each(has, x, z, (q) => Math.hypot(q[0] - x, q[1] - z) < B.apart)) return null; return p; };
  const put = (x, z, p, id, a, b) => { add(has, x, z, [x, z]); out.push({ x, z, p, id, h: B.tall[0] + (B.tall[1] - B.tall[0]) * rnd(a, b, 45) }); };
  const thicket = (x, z, p, id, a, b, wild) => { put(x, z, p, id, a, b); const more = Math.floor(rnd(a, b, 41) * 2.6); for (let e = 0; e < more; e++) { const t = 6.283 * rnd(a + e * 7919, b, 42), d = B.apart + 0.9 * rnd(a, b + e * 7919, 43), x2 = x + Math.cos(t) * d, z2 = z + Math.sin(t) * d, q = fit(x2, z2, wild); if (q) put(x2, z2, q, id + 1 + e, a + 1 + e, b + 7); } };
  // (the close ones first, so the woods' own keep off them)
  round.forEach((P, l) => { if (!P) return;
    const y0 = L.heightAt(P.x, P.z), way = (x, z) => { const d = Math.hypot(x - P.x, z - P.z); let was = y0; for (let s = 4; s <= d; s += 4) { const a = P.x + (x - P.x) * s / d, b = P.z + (z - P.z) * s / d, k = L.cellAt(a, b), h = L.heightAt(a, b); if (k < 0 || L.kind[k] === 0 || L.kind[k] > 4 || (s > 16 && Math.abs(h - was) > 3.2)) return false; was = h; } return true; };
    let got = 0; for (let t = 0; t < B.tries && got < B.close; t++) { const a = 6.283 * (rnd(l, t, 46) + got) / B.close, d = B.from + (B.to - B.from) * rnd(l, t, 47), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d, p = fit(x, z, false); if (!p || !way(x, z)) continue; thicket(x, z, p, m * m * 4 + (l * 64 + got) * 4, 9001 + l * 64 + got, 17, false); got++; }
  });
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) for (let t = 0; t < 4; t++) {
    const x = (i + rnd(i, j, 51 + t * 2)) * B.every - half, z = (j + rnd(i, j, 52 + t * 2)) * B.every - half, k = L.cellAt(x, z); if (k < 0 || L.height[k] > B.high) continue; const p = fit(x, z, true); if (!p) continue; thicket(x, z, p, (j * m + i) * 4, i, j, true); break;
  }
  return { list: out, by: (x, z, r) => each(has, x, z, (q) => Math.hypot(q[0] - x, q[1] - z) < r) };
}

// THE GROUND AS IT IS DRAWN near the eye: land.js's triangles at this step (each square split as chunkArrays splits it)
export function drawnHeight(L, step = 1) {
  const n = L.n, H = L.height, half = L.world / 2, c = L.cell, C = L.clearing || null;
  // (with a clearing (clearing.js), as the ground is drawn there)
  if (C) { const own = drawnHeight(Object.create(L, { clearing: { value: null } }), step); return (x, z) => C.lower(own(x, z), x, z); }
  return (x, z) => {
    const fx = Math.max(0, Math.min(n - 1.001, (x + half) / c - 0.5)), fz = Math.max(0, Math.min(n - 1.001, (z + half) / c - 0.5));
    const i = Math.floor(fx / step) * step, j = Math.floor(fz / step) * step, p = Math.min(n - 1, i + step), q = Math.min(n - 1, j + step), u = p > i ? (fx - i) / (p - i) : 0, v = q > j ? (fz - j) / (q - j) : 0;
    const a = H[j * n + i], b = H[j * n + p], d = H[q * n + i], e = H[q * n + p];
    if (Math.abs(a - e) < Math.abs(b - d)) return v >= u ? a * (1 - v) + d * (v - u) + e * u : a * (1 - u) + b * (u - v) + e * v;
    return u + v <= 1 ? a * (1 - u - v) + b * u + d * v : e * (u + v - 1) + b * (1 - v) + d * (1 - u);
  };
}
// how far every cell is from the nearest cell `is` says yes to, in metres (two sweeps, eight ways)
export function farFrom(L, is) {
  const n = L.n, d = new Float32Array(n * n).fill(1e6), D = Math.SQRT2;
  for (let k = 0; k < n * n; k++) if (is(k)) d[k] = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; let v = d[k]; if (i > 0) v = Math.min(v, d[k - 1] + 1); if (j > 0) { v = Math.min(v, d[k - n] + 1); if (i > 0) v = Math.min(v, d[k - n - 1] + D); if (i < n - 1) v = Math.min(v, d[k - n + 1] + D); } d[k] = v; }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; let v = d[k]; if (i < n - 1) v = Math.min(v, d[k + 1] + 1); if (j < n - 1) { v = Math.min(v, d[k + n] + 1); if (i < n - 1) v = Math.min(v, d[k + n + 1] + D); if (i > 0) v = Math.min(v, d[k + n - 1] + D); } d[k] = v; }
  for (let k = 0; k < n * n; k++) d[k] *= L.cell;
  return d;
}
// what the place is like: slope in degrees over about 6 m, the drop within 5 m, how near the shore, how wet, and how much of a
// crest it is (the ground lower all round, 45 m off), each 0..1; along: the way
// along the slope, level; gully: how much of a fold in the face it is
// (its shape read off the finest ground at every quality, so the same plants stand on the same spots; only the foot follows
// the ground as this quality draws it)
export const placeOf = (L, step) => drain(placeSteps(L, step));
function* placeSteps(L, step = 1) {
  const sea = farFrom(L, (k) => L.kind[k] === 0); yield; const fresh = farFrom(L, (k) => L.kind[k] === 5 || L.kind[k] === 6); yield;
  const far = around(L, 11); yield; const by = around(L, 3), F = { sea, fresh, far, by }; yield;          // (the ground's mean height within about 45 m and 12 m)
  return Object.assign(placeWith(L, F, step), { F });
}
function placeWith(L, { sea, fresh, far, by }, step) {
  const y = drawnHeight(L, 1), foot = step === 1 ? y : drawnHeight(L, step), H = L.height;
  return (x, z) => {
    const h = y(x, z), k = L.cellAt(x, z), gx = y(x + 3, z) - y(x - 3, z), gz = y(x, z + 3) - y(x, z - 3), gl = Math.hypot(gx, gz) || 1;
    const round = k < 0 ? 0 : far[k] - H[k], shore = k < 0 ? 0 : (1 - ease(110, 320, sea[k])) * (1 - ease(18, 50, h));
    return { y: step === 1 ? h : foot(x, z), own: h, k, slope: Math.atan(gl / 6) * 180 / Math.PI, shore, wet: k < 0 ? 0 : Math.max(1 - ease(50, 170, fresh[k]), ease(3, 14, round) * 0.75), crest: ease(8, 26, -round), gully: k < 0 ? 0 : ease(0.4, 3.5, by[k] - H[k]), along: [-gz / gl, gx / gl],
      get drop() { let low = h; for (let a = 0; a < 8; a++) low = Math.min(low, y(x + Math.cos(a * Math.PI / 4) * 5, z + Math.sin(a * Math.PI / 4) * 5)); return h - low; } };
  };
}
// the mean height of the ground in the square of r cells each way round every cell (two running sums)
function around(L, r) {
  const n = L.n, H = L.height, row = new Float32Array(n * n), out = new Float32Array(n * n), c = (v) => Math.max(0, Math.min(n - 1, v)), w = 2 * r + 1;
  for (let j = 0; j < n; j++) { let s = 0; for (let i = -r; i <= r; i++) s += H[j * n + c(i)]; for (let i = 0; i < n; i++) { row[j * n + i] = s / w; s += H[j * n + c(i + r + 1)] - H[j * n + c(i - r)]; } }
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -r; j <= r; j++) s += row[c(j) * n + i]; for (let j = 0; j < n; j++) { out[j * n + i] = s / w; s += row[c(j + r + 1) * n + i] - row[c(j - r) * n + i]; } }
  return out;
}
// how much of a tree's ground this is: 1 up to TREE_FROM, 0 from TREE_TO, and 0 on a rim whose ground is gone beside it
export const treeGround = (p) => (1 - ease(TREE_FROM, TREE_TO, p.slope)) * (1 - ease(6.6, 8.2, p.drop));
// how many of the plants of a steep place find a hold: all to 64 degrees, under half at 76, none on a wall
export const holdOn = (slope) => 1 - 0.6 * ease(64, 76, slope) - 0.4 * ease(76, 83, slope);
// THE LEDGES: a steep face holds plants in joined strips along its beds and down its folds, with bare rock between, never dotted
// over it: how good a hold this spot is, 0..1 (long along the face, a few metres high); all of it at 50 degrees and under
export const ledge = (x, y, z, slope, gully = 0) => { const on = ease(50, 62, slope), v = 0.72 * vnoise((x + z) / 34 + 300, y / 8) + 0.28 * vnoise(x / 15, z / 15 + 70); return 1 - on + on * ease(0.5, 0.6, v + 0.3 * gully); };

// WHICH PLANT STANDS FOR ONE OF THE LAND'S TREES (`was`, h metres tall) where a tree can stand: [its kind, its height]
function standsFor(x, z, h, was, p, walk) {
  const r1 = rnd(x, z, 1), r2 = rnd(x, z, 2), r3 = rnd(x, z, 4);
  if (was === 'palm') return [r3 < 0.42 ? 'palm' : 'palmTall', h * (0.8 + 0.45 * r2)]; if (was === 'treeFern' || was === 'cycad' || was === 'horsetail') return [was, h];
  if (was === 'oak' || was === 'beech') {
    const grove = vnoise(x / 55, z / 55), grove2 = vnoise(x / 38 + 90, z / 38);
    // (lower toward the cliff's edge and on a wind-swept top, so a wood runs down into scrub and a skyline is a low thicket,
    // not single tall trees)
    const H = Math.min(h, 26 - 18 * ease(38, TREE_TO, p.slope)) * 0.95 * (1 - 0.42 * p.crest), wetK = p.wet * (0.35 + 0.9 * grove2);
    // (a palm stands clear of the trees round it, so palms show from the air: on the low ground by the shore most of all, in
    // wet valleys some, and one here and there through every wood)
    if (r2 < p.shore * 0.72) return [r3 < 0.42 ? 'palm' : 'palmTall', Math.max(7, Math.min(18, H * (0.8 + 0.6 * r1)))];
    if (H < 10 && r3 < 0.03 + 0.82 * wetK) return [r1 * 7 % 1 < 0.7 ? 'treeFern' : 'banana', Math.max(3.4, Math.min(7.4, H * 0.8))];
    if (!walk && r3 < 0.04 + 0.42 * wetK) return ['bamboo', Math.max(7, Math.min(13, H))];
    if (p.crest < 0.4 && r2 > 0.955 - 0.14 * p.wet) return [r3 < 0.35 ? 'palm' : 'palmTall', Math.max(10, Math.min(20, H * (1.1 + 0.35 * r1)))];
    // (kinds in loose groves, no two the same side by side: each tree's own number decides within what its grove leans to)
    const u = frac(r3 * 9.7 + r2 * 3.1), v = u + 0.5 * (grove - 0.5);
    if (u < 0.09) return ['fig', H * 0.92]; if (v < 0.3 + p.crest) return ['crown', H * 0.95];
    return [u < 0.55 ? 'tall' : u < 0.78 ? 'tallDark' : 'tallIvy', Math.min(21, H * (1.12 + 0.3 * r1))];
  }
  if (was === 'hazel') return h > 1.5 && r2 < 0.15 + 0.5 * p.wet ? [r3 < 0.45 ? 'treeFern' : r3 < 0.75 ? 'banana' : 'elephantEar', r3 < 0.75 ? Math.max(2.6, h * 1.1) : 1.3 * (0.8 + 0.4 * r3)] : ['figBush', h * 0.95];
  return [r2 < 0.25 + 0.3 * p.wet && h > 0.8 ? 'elephantEar' : 'groundFern', Math.max(0.7, h)];          // (lady fern, bracken)
}

// how far round its stalk a low plant hides the ground, against its height (measured on the plants as grown: rigs/slice-4/island/n/crowns.mjs)
const COVER = { groundFern: 0.6, elephantEar: 0.45, figBush: 0.42, cycad: 0.35, banana: 0.14, treeFern: 0.08, bamboo: 0.12, horsetail: 0.12, longGrass: 0.3 };

// THE PLANTING: -> { kind: Float32Array [x, y, z, height, ...] } for each of KINDS; `stats` counts what became of the land's own
//   step: the ground's finest step at this quality (its heights as drawn); more: how much grows between the land's own
//   plants (1: Normal and Gaming; Potato less, so it draws no more plants than the land has trees)
//   from[kind]: which of the land file's trees each one is (its number there, the same on every load and at every quality: gather.js
//   makes the id of it); round: the places with berries laid close by (some of the landing places); gather: whether the island has its berry bushes, and its boulders drawn with nothing growing in them; of what grows between them, a tree fern has a number of its own under -1 and the rest have none (-1)
// (jungleSteps: the same work a piece at a time, steps.js)
export const plantJungle = (L, how) => drain(jungleSteps(L, how));
//   loose: hand back as well what loose.js goes by (out.loose), worked out from the land as it was before any clearing was cut, at its finest
//   step: { kind: which of KINDS stands for each of the land's trees (255: none), wet: how damp each cell is, 0..255, bank: how far each is from
//   fresh water, in quarters of a metre, up to 255, cover: how far round each of the land's plants its low leaves hide the ground (metres; 0: they do
//   not), hidden(x, z): is that spot under one of the low plants that grow between them, leafy(x, z): how thick the forest floor's own
//   small plants stand there, 0..1 }
// (had: this very planting, worked out somewhere else, aheadworker.js, and handed over as handed() below gives it: only what cannot be handed over, the two
// functions of `loose`, is then made here. The same land and the same step, more, gather and loose, or it is another planting: ahead.js sees to that)
export function* jungleSteps(L, { step = 1, more = 1, gather = true, round = berried(L), loose = false, had = null } = {}) {
  const T = L.trees || [], C = L.clearing || null, names = L.header.treeKinds, at = had ? Object.assign(placeWith(L, had.F, step), { F: had.F }) : yield* placeSteps(L, step), out = {}, from = {}, half = L.world / 2, n = L.n; let src = -1;
  for (const k of KINDS) { out[k] = had ? had.out[k] : []; from[k] = had ? had.from[k] : []; }
  const stats = had ? had.stats : { land: T.length / 6, trunks: 0, trunksKept: 0, steepTrees: 0, steepShrubs: 0, bareSteep: 0, drowned: 0, under: 0, open: 0 };
  const put = (kind, x, z, h, p) => { if ((C && !C.plantAt(x, z)) || (gather && inStone(L, x, z))) return; if (L.kind[p.k] === 6 && L.water[p.k] - p.y > DROWNED) return; const s = footIn(kind, h, p.slope); out[kind].push(x, p.y - s, z, h); from[kind].push(src); };
  // (the wood round a cell, by the land's own trees over 2.5 m, for what grows between them; and each trunk by its cell)
  const near = had ? had.near : new Uint8Array(n * n);
  // (and where the animals' land has wood to hide in: the ecosystem counts the trees with a trunk of 8 cm or more in each square
  // of 20 m, labs/ecosystem-rt/world.js `forest`; in a square with none nothing over LOW is added on ground they walk)
  const SQ = 20, sn = Math.ceil(L.world / SQ), wood = had ? had.wood : new Uint8Array(sn * sn), sq = (x, z) => Math.floor((z + half) / SQ) * sn + Math.floor((x + half) / SQ);
  if (!had) for (let t = 0; t < T.length; t += 6) if (T[t + 4] >= 0.08) wood[sq(T[t], T[t + 1])] = 1;
  const lie = loose ? had ? { ...had.lie } : { kind: new Uint8Array(T.length / 6).fill(255), wet: new Uint8Array(n * n), bank: new Uint8Array(n * n), cover: new Float32Array(T.length / 6) } : null, uncut = lie && C ? placeWith(Object.create(L, { clearing: { value: null } }), at.F, 1) : at;
  if (lie && !had) { const { fresh, far } = at.F, H = L.height; for (let k = 0; k < n * n; k++) { lie.wet[k] = Math.round(255 * Math.max(1 - ease(50, 170, fresh[k]), ease(3, 14, far[k] - H[k]) * 0.75)); lie.bank[k] = Math.min(255, Math.round(fresh[k] * 4)); } yield; }
  // a shrub, a cycad or a fern on a steep place: smaller the steeper, and as big as a small tree where the slope is
  // only just too steep for one, so the green of a wood runs on unbroken down into scrub
  const cling = (x, z, p, size, r) => {
    const s = ease(50, 76, p.slope), fern = 0.12 + 0.23 * s;
    if (r < fern) put('groundFern', x, z, (1.7 - 0.3 * s) * size, p); else if (r > 0.94) put('cycad', x, z, 2.4 * size, p); else put('figBush', x, z, (5.6 - 2.4 * s) * (1.45 - 0.45 * ease(54, 66, p.slope)) * size * (more < 1 ? 1.15 : 1), p);
    stats.steepShrubs++;
  };
  if (!had) for (let t = 0; t < T.length; t += 6) {
    if (t % 6000 === 0) yield; src = t / 6;
    const x = T[t], z = T[t + 1], h = T[t + 3], was = names[T[t + 5]], p = at(x, z); if (p.k < 0) continue;
    const r1 = rnd(x, z, 1), r2 = rnd(x, z, 2), r3 = rnd(x, z, 4), size = 0.8 + 0.4 * r3, trunk = T[t + 4] >= 0.02, walk = p.slope <= WALK && L.slope[p.k] <= WALK;
    if (lie) { const q = C && Math.hypot(x - C.x, z - C.z) < C.r + 20 ? uncut(x, z) : p, on = q.slope <= WALK && L.slope[q.k] <= WALK; if (!((L.kind[q.k] === 6 || (L.kind[q.k] === 5 && !trunk)) && L.water[q.k] - q.own > DROWNED) && r1 < (on ? 1 : treeGround(q)) && !inStone(L, x, z)) { const [k, tall] = standsFor(x, z, h, was, q, on); if (trunk) lie.kind[src] = KINDS.indexOf(k); lie.cover[src] = (COVER[k] || 0) * tall; } }
    if (h > 2.5 && trunk) { const i = p.k % n, j = (p.k / n) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < n && v < n) near[v * n + u] = Math.min(255, near[v * n + u] + (a || b ? 1 : 3)); } }
    // (DINO VIEW 4: the land file was planted before its lakes were filled, and trees stood out of the middle of them. One whose foot is
    // under a lake's water, where no animal walks, is not drawn, nor a shrub under a river's; a trunk in a river, which animals wade, stays)
    const water = L.kind[p.k] === 6 || (L.kind[p.k] === 5 && !trunk) ? L.water[p.k] : NaN; if (water - p.y > DROWNED) { stats.drowned++; continue; }
    if (trunk && walk) stats.trunks++;
    const tree = was === 'oak' || was === 'beech', stay = walk ? 1 : treeGround(p);
    // THE STEEP: no tree. One or two small plants in place of a big one, where they find a hold
    if (r1 >= stay) {
      if (tree) stats.steepTrees++;
      const hold = holdOn(p.slope) * ledge(x, p.y, z, p.slope, p.gully); if (r2 > hold) { stats.bareSteep++; continue; }
      cling(x, z, p, size, r3);
      // (a tree's crown covered several metres of slope: small plants beside it along the ledge, touching, cover it; none
      // down on ground the animals walk)
      src = -1; const extra = !more ? 0 : tree ? 6 : was === 'hazel' && h > 2 ? 3 : 0;
      for (let e = 0; e < extra; e++) {
        const u = rnd(x, z, 5 + e), d = (e % 2 ? -1 : 1) * (1.5 + 0.9 * u) * (1 + (e >> 1)), w = 2.4 * (rnd(x, z, 8 + e) - 0.5), x2 = x + p.along[0] * d - p.along[1] * w, z2 = z + p.along[1] * d + p.along[0] * w, q = at(x2, z2);
        if (q.k >= 0 && q.y > L.sea + 0.5 && q.slope > WALK && rnd(x2, z2, 6) < holdOn(q.slope) * ledge(x2, q.y, z2, q.slope, q.gully) * 1.2) cling(x2, z2, q, 0.75 + 0.45 * u, frac(u * 7.3 + e * 0.37));
      }
      continue;
    }
    if (trunk && walk) stats.trunksKept++;
    const [kind, tall] = standsFor(x, z, h, was, p, walk); put(kind, x, z, tall, p);
  }
  src = -1;
  // (the bush with its berries and the same bush without them stand on the same spot: plants.js draws one or the other)
  yield; const berries = gather && !had ? berrySpots(L, at, near, round) : { list: [], by: () => false }; yield; for (const b of berries.list) for (const k of ['berry', 'berryBare']) { src = b.id; put(k, b.x, b.z, wood[sq(b.x, b.z)] ? b.h : LOW, b.p); } src = -1;
  // BETWEEN THE TREES OF A WOOD: a try every UNDER metres where the land has trees round the spot; and THE OPEN GRASS
  // (each says what grows at its own try: [kind, x, z, height, p, 1 for one with a number of its own], or null)
  const UNDER = more >= 1 ? 3.8 : 9, OPEN = more >= 1 ? 5 : 11, m1 = Math.ceil(L.world / UNDER), m2 = Math.ceil(L.world / OPEN);
  const between = (i, j, U, at, close) => {
    const x = (i + rnd(i, j, 11)) * U - half, z = (j + rnd(i, j, 12)) * U - half, k = L.cellAt(x, z); if (k < 0 || near[k] < 1 || near[k] >= 14 || L.kind[k] < 2 || L.kind[k] > 4 || L.slope[k] > TREE_TO || close(x, z)) return null;
    const p = at(x, z), r = rnd(i, j, 13), s = 0.8 + 0.5 * rnd(i, j, 14); if (p.slope > TREE_TO) return null;
    // (the wood's edge, where few trees stand round the spot, is bushier: it runs down to the grass through shrubs)
    if (!wood[sq(x, z)] && p.slope <= WALK + 3) return r < 0.55 ? [r < 0.35 ? 'groundFern' : 'figBush', x, z, LOW * (0.7 + 0.3 * rnd(i, j, 14)), p] : null;
    const edge = near[k] <= 2 ? 0.22 : 0.3 * p.crest, bush = 0.44 - edge;
    if (r < bush) return ['groundFern', x, z, 1.25 * s, p]; if (r < bush + 0.26 * p.wet) return ['elephantEar', x, z, 1.3 * s, p]; if (r < 0.86) return ['figBush', x, z, (1.2 + 1.5 * rnd(i, j, 15) ** 2) * s, p]; return r < 0.91 && !(p.slope <= WALK) ? ['treeFern', x, z, 2.8 * s, p, 1] : null;
  };
  const outOnGrass = (i, j, U, at, close) => {
    const x = (i + rnd(i, j, 21)) * U - half, z = (j + rnd(i, j, 22)) * U - half, k = L.cellAt(x, z); if (k < 0 || near[k] > 0 || L.kind[k] !== 2 || L.slope[k] > 34 || close(x, z)) return null;
    const patch = vnoise(x / 26 + 7, z / 26), r = rnd(i, j, 23);
    // (thicker along a wood's edge, so grass meets trees through ferns and low bushes, not at a line)
    let by = 0; for (const [a, b] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) { const e = L.cellAt(x + a, z + b); if (e >= 0 && near[e] > 0) by = 1; }
    if (r > Math.max(by * 0.8, ease(0.42, 0.78, patch) * 0.85)) return null;
    const p = at(x, z), q = rnd(i, j, 24), s = 0.75 + 0.25 * rnd(i, j, 25); return [q < (by ? 0.25 : 0.68) ? 'longGrass' : q < (by ? 0.65 : 0.86) ? 'groundFern' : 'figBush', x, z, LOW * s, p];
  };
  const close = (x, z) => berries.by(x, z, 1.3);
  if (!had) for (let j = 0; j < m1; j++) { if (j % 16 === 0) yield; for (let i = 0; i < m1; i++) { const g = between(i, j, UNDER, at, close); if (!g) continue; if (g[5]) src = -2 - (more >= 1 ? 0 : 4e6) - (j * m1 + i); put(g[0], g[1], g[2], g[3], g[4]); src = -1; stats.under++; } }
  if (!had) for (let j = 0; j < m2; j++) { if (j % 16 === 0) yield; for (let i = 0; i < m2; i++) { const g = outOnGrass(i, j, OPEN, at, close); if (g) { put(g[0], g[1], g[2], g[3], g[4]); stats.open++; } } }
  // (the same at Normal's own spacing whatever the quality, on the uncut land, no berry bush asked about: how far under a low plant's leaves a spot is, looked up a spot at a time)
  if (lie) lie.hidden = (x, z) => { for (const [f, U] of [[between, 3.8], [outOnGrass, 5]]) { const a = (x + half) / U, b = (z + half) / U, o = 1.3 / U; for (let j = Math.floor(b - o - 1); j <= b + o; j++) for (let i = Math.floor(a - o - 1); i <= a + o; i++) { const g = f(i, j, U, uncut, (u, v) => (u - x) ** 2 + (v - z) ** 2 > 1.69); if (g && (g[1] - x) ** 2 + (g[2] - z) ** 2 < (COVER[g[0]] * g[3]) ** 2) return true; } } return false; };
  // (and how thick the floor's own low plants stand there, 0..1: floorSpots below, on the ground it plants)
  if (lie) lie.leafy = (x, z) => { const k = L.cellAt(x, z); return k < 0 || near[k] < 1 || L.kind[k] < 2 || L.kind[k] > 4 || L.slope[k] > 58 ? 0 : drift(x, z); };
  if (!had) for (const k of KINDS) { out[k] = Float32Array.from(out[k]); from[k] = Int32Array.from(from[k]); yield; }
  if (lie) out.loose = lie; Object.defineProperty(out, 'F', { value: at.F }); out.from = from; out.gather = gather; out.stats = stats; out.near = near; out.wood = wood; return out;
}
// a planting as it can be handed from a worker to the page: its numbers only, no functions (`had` above takes it up again)
export function handed(P) { const { kind, wet, bank, cover } = P.loose || {}; return { out: Object.fromEntries(KINDS.map((k) => [k, P[k]])), from: P.from, stats: P.stats, near: P.near, wood: P.wood, F: P.F, lie: P.loose ? { kind, wet, bank, cover } : null }; }
// (how thick they stand at a spot, 0..1: in drifts)
const drift = (x, z) => 0.12 + 0.88 * ease(0.36, 0.56, vnoise(x / 5, z / 5 + 40));
// THE FOREST FLOOR'S LOW PLANTS near the eye (as land.js grassSpots does the open grass: steady for a place, laid out round
// the eye, each risen by its own distance): small ferns and broad-leaved seedlings wherever the land has trees round the
// spot, on soil or rock, up to where nothing low holds. P: plantJungle's (its `near`): [x, y, z, turn, size, kind 0..kinds-1] ...
export function floorSpots(L, P, y, x, z, r, every = 1.6, kinds = 2) {
  const C = L.clearing || null, out = [], i0 = Math.floor((x - r) / every), i1 = Math.ceil((x + r) / every), j0 = Math.floor((z - r) / every), j1 = Math.ceil((z + r) / every);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const px = (i + rnd(i, j, 31)) * every, pz = (j + rnd(i, j, 32)) * every; if ((px - x) ** 2 + (pz - z) ** 2 > r * r || (C && !C.plantAt(px, pz)) || (P.gather && inStone(L, px, pz))) continue;
    const k = L.cellAt(px, pz); if (k < 0 || P.near[k] < 1 || L.kind[k] < 2 || L.kind[k] > 4 || L.slope[k] > 58) continue;
    // (in drifts where they touch, bare litter between: never single plants evenly set out)
    if (rnd(i, j, 33) > drift(px, pz)) continue;
    const kind = Math.min(kinds - 1, Math.floor(rnd(i, j, 34) * 0.6 * kinds + 0.8 * kinds * (vnoise(px / 9 + 9, pz / 9) - 0.3)));
    out.push(px, y(px, pz), pz, rnd(i, j, 35) * 6.283, 0.7 + 0.6 * rnd(i, j, 36), Math.max(0, kind));
  }
  return out;
}
