// EACH WORLD'S OWN THING (PLANETS 3; the game's maker, 2026-11-30: "It would be cool if some had some rocks or shorter
// spire type things, like termite mounds. Others should have a bunch of dry lake/pond beds. Others might have actual
// lakes and ponds."). Which world gains what: src/planet/kinds.js MEADOW_WORLDS / CANYON_WORLDS `feature`. Plain
// numbers, no THREE: the land (src/planet/land.js), the cover (src/planet/cover.js) and the tests read the same.
//
//   boulderField(seed)(x, z)   0..1: how much of a boulder field a point is (a slow noise: fields with open ground
//                              between), on the boulder worlds
//   moundList(land)            THE TERMITE MOUNDS of a mound world, every one on the ground (MOUND_STRIDE numbers each)
import { fbm, smooth, subSeed, rng, hash2 } from './noise.js';
import { blur } from './shapes.js';

// (the land's width, src/planet/land.js WIDTH: not imported, as land.js imports this)
const WIDTH = 2048;

// THE BOULDER FIELDS (meadow 2, canyon 3): where a slow noise is high, a field; how much rock is painted under one (so it
// shows from the air and far off); no field boulder nearer the landing place than where its mark has eased to `clear`
// (about 55 m from its middle, past the ramp's foot and the camera's own space; never on the wreck's, the pods' or the walks' marks)
export const BOULDERS = { cells: 6, from: 0.02, to: 0.3, paint: 0.5, clear: 0.55, lone: 0.004 };
export function boulderField(seed) {
  const f = fbm({ cells: BOULDERS.cells, n: 3, seed: subSeed(seed, 'boulder field') });
  return (x, z) => smooth(BOULDERS.from, BOULDERS.to, f((x + WIDTH / 2) / WIDTH, (z + WIDTH / 2) / WIDTH));
}

// ── THE TERMITE MOUNDS (the Mound meadow's domes, the Mound canyon's tall fluted mounds): meshes, drawn by the cover
// (src/planet/cover.js), placed here once for the whole ground (it repeats, so they do too): in colonies by a slow noise,
// each a little different. Kept off rock, steep ground, woods, and the landing place with the wreck, the pods and the
// walks (none nearer its middle than `keep` metres); at least `near` of them within keep..`show` metres of it, in three of
// its four quarters at least, so some are in sight of the ramp.
//   domes: one in a cell of `cell` metres, by the colony's chance; tall mounds: clusters of F.group[0..1] round a middle,
//   one cluster in a cell of `clusterCell` metres
export const MOUNDS = { keep: 85, show: 200, near: 12, steep: 25, rock: 0.3, crown: 0.25, crownNear: 0.75, cell: 14, clusterCell: 56, colony: [0.0, 0.35], spread: 0.45, sink: 0.08 };
// numbers each: x, y (the lowest ground under its foot), z, height, which shape (0..3), squash across, its turn, its lean
// (radians), which way it leans, its shade (0.85 .. 1.15)
export const MOUND_STRIDE = 10;
// THE MOUNDS' MESHES (src/planet/cover.js moundShapes): sides x rings of each shape on high and on the other levels;
// the layer's reach (times the quality's) and how many at most on each level (about 60,000 triangles on high, 25,000 on
// medium, 8,000 on low: PLAN ruling 6)
export const MOUND_SHAPES = { high: [10, 8], other: [7, 5] };
export const MOUND_LOOK = { reach: 240, most: { high: 350, medium: 320, low: 100 } };
export function moundList(land) {
  const F = land.feature; if (!F || (F.id !== 'domes' && F.id !== 'mounds')) return new Float32Array(0);
  const P = land.width, L = land.landing, seed = land.seed, sd = subSeed(seed, 'mound') | 0, tall = F.id === 'mounds', out = [];
  const colony = fbm({ cells: 5, n: 3, seed: subSeed(seed, 'mound colony') }), wrap = (d) => d - P * Math.round(d / P);
  const col = (x, z) => smooth(MOUNDS.colony[0], MOUNDS.colony[1], colony((x + P / 2) / P, (z + P / 2) / P));
  const ok = (x, z, h, near = false) => {
    if (Math.hypot(wrap(x - L.x), wrap(z - L.z)) < MOUNDS.keep) return false;
    // (out of the woods, as a rule; the near ones may stand at a wood's edge, so some are in sight of the ramp)
    if (land.rockAt(x, z) > MOUNDS.rock || land.slopeAt(x, z) > MOUNDS.steep || land.crownAt(x, z) > (near ? MOUNDS.crownNear : MOUNDS.crown) || land.landingAt(x, z) > 0.02) return false;
    if (land.basinAt && land.basinAt(x, z) > 0) return false;
    return true;
  };
  const add = (x, z, h, k1, k2, near = false) => {
    if (!ok(x, z, h, near)) return false;
    // (the lowest ground under its foot: a tall one's spread foot and fins reach about 0.45 of its height out)
    const r = h * (tall ? 0.42 : 0.6); let y = land.heightAt(x, z);
    for (let a = 0; a < 6; a++) y = Math.min(y, land.heightAt(x + Math.cos(a * 1.047) * r, z + Math.sin(a * 1.047) * r));
    const u = (q) => hash2(k1, k2, sd + q);
    out.push(wrap(x), y - h * MOUNDS.sink, wrap(z), h, Math.floor(u(1) * 4), 0.85 + 0.3 * u(2), u(3) * Math.PI * 2, u(4) * (tall ? 0.1 : 0.05), u(5) * Math.PI * 2, 0.85 + 0.3 * u(6));
    return true;
  };
  const size = (q) => F.h[0] + (F.h[1] - F.h[0]) * Math.pow(q, 1.2);
  // (the near ones first: on bearings round the landing place, each moved on along its bearing until it stands well)
  const R = rng(subSeed(seed, 'mounds near')), a0 = R() * Math.PI * 2;
  for (let q = 0; q < MOUNDS.near + 2; q++) {
    const a = a0 + q * Math.PI * 2 / (MOUNDS.near + 2) + (R() - 0.5) * 0.4;
    for (let t = 0; t < 24; t++) {
      // (along its bearing, and if nothing will stand there, a little either side of it)
      const d = MOUNDS.keep + 5 + (MOUNDS.show - MOUNDS.keep - 10) * ((R() + t / 12) % 1), aa = a + (t >= 12 ? (R() - 0.5) * 0.5 : 0), x = L.x + Math.cos(aa) * d, z = L.z + Math.sin(aa) * d;
      if (tall ? cluster(x, z, 9000 + q, true) : add(x, z, size(R()), 9000 + q, t, true)) break;
    }
  }
  function cluster(cx, cz, k, sure) {
    if (!ok(cx, cz, 0, sure)) return false;
    const n = F.group[0] + Math.floor(hash2(k, 7, sd) * (F.group[1] - F.group[0] + 1)), big = size(0.6 + 0.4 * hash2(k, 8, sd));
    let placed = add(cx, cz, big, k, 0, sure) ? 1 : 0;
    for (let m = 1; m < n; m++) {
      const a = hash2(k, 10 + m, sd) * Math.PI * 2, d = 3 + 9 * hash2(k, 30 + m, sd);
      if (add(cx + Math.cos(a) * d, cz + Math.sin(a) * d, big * (0.35 + 0.5 * hash2(k, 50 + m, sd)), k, m)) placed++;
    }
    return sure ? placed > 0 : true;
  }
  // (then the colonies over the whole ground)
  const C = tall ? MOUNDS.clusterCell : MOUNDS.cell, n = Math.round(P / C), CC = P / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -P / 2 + (i + hash2(i, j, sd + 101)) * CC, z = -P / 2 + (j + hash2(i, j, sd + 102)) * CC;
    const c = col(x, z); if (hash2(i, j, sd + 103) >= c * MOUNDS.spread * (tall ? 1.4 : 1)) continue;
    if (tall) cluster(x, z, i * 1000 + j + 20000, false); else add(x, z, size(hash2(i, j, sd + 104)), i, j);
  }
  return Float32Array.from(out);
}

// ── DRY BEDS (and the second builder's lakes: the same stamp with a bowl) ──────────────────────────────────────────
// The game's maker: "Others should have a bunch of dry lake/pond beds ... The dry lake areas should be completely flat,
// with hills and varied terrain around them." Each bed sits in a hollow of the land (its place slid downhill on the land
// blurred over 20 m), its outline ragged; its level the LOWEST height round its outline less a little, so the land
// round it is never under it; inside the outline the height IS the level (completely flat: nothing is added after);
// over a band outside it the land eases back to itself but never below the level, so a bed is always a flat hollow
// with the land rising round it. Placed after the mesas, spires and short spires, from its own random numbers, clear of
// them, of the landing place (`keep` and its reach) and of each other; the first in sight of the landing place, lower
// than it where the land allows.
//   F = { basin: 'bed' | 'lake', count: [least, most], r: [radius, m], depth (a lake's bowl, m) }
//   returns [{ type, x, z, r, edge, reach, level, depth, turn }]
export const BASIN = { hills: 3, warp: 0.22, bite: 0.1, edge: [14, 0.5], uneven: { meadow: 18, canyon: 14 }, under: 0.3, slide: 6, tries: 700, show: [220, 450], mark: 3, rim: 8 };
// A LAKE'S BOWL (PLANETS 3 ruling 8: "a bowl at most 0.8 m deep, 0.35 m within 4 m of the shore, never steeper than 12
// degrees"): the bed under the water falls from the shore to `depth` over `bowl` metres in from it (a smooth step: its
// steepest 1.5 x depth / bowl, 6.2 degrees at 0.8 m, a little more where its ragged outline crowds it; 0.23 m at 4 m in),
// so a small pond is shallower than a big lake
export const LAKE = { bowl: 11, deepest: 0.8 };
const sampleAt = (H, N, P, x, z) => { const T = P / N, fx = (x + P / 2) / T, fz = (z + P / 2) / T, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, m = N - 1; const a = H[(iz & m) * N + (ix & m)], b = H[(iz & m) * N + ((ix + 1) & m)], c = H[((iz + 1) & m) * N + (ix & m)], d = H[((iz + 1) & m) * N + ((ix + 1) & m)]; return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz; };
const NEAR_TRIES = 300;
// (the ones round the landing place, in sight as the ship comes down: how many at most besides the one in sight, how far
// past the keep, the tries for each, the height over the pad they are seen from (src/planet/landing.js SETDOWN.over), a
// bed's least rise of the land round it on average (BASIN.hills), and their sizes in their world's range: the small ones
// (no bigger than WATER_SEEN.small) from its upper part, so they show; the big ones its lower part, so they fit)
export const AROUND = { most: 6, out: 250, tries: 60, over: 40, hills: 3, size: [0.3, 0.7], sizeBig: [0, 0.5] };
// (the land smoothed over 10 m, which a basin slides down: made once for a world's lists, `low`, as nothing is stamped
// between them; making it twice on Earth's meadow, lakes then ponds, was 15 ms of its land's time)
// (by blurDown: the same sums as shapes.js blur, in the same order, to the last bit, but down the columns a whole row at a
// time, which a computer's memory serves far quicker than one column at a time: 30 ms of a basin world's land, now about 10)
export const basinLow = (ctx) => blurDown(ctx.H, ctx.N, Math.round(10 / ctx.T), 2);
function blurDown(src, N, r, passes) {
  if ((N & (N - 1)) !== 0) return blur(src, N, r, passes);
  const a = Float32Array.from(src), b = new Float32Array(N * N), acc = new Float64Array(N), m = N - 1;
  const R = Math.max(1, Math.round(r)), w = 1 / (2 * R + 1);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < N; j++) {                       // along the rows, as blur
      const row = j * N; let s = 0;
      for (let d = -R; d <= R; d++) s += a[row + (d & m)];
      for (let i = 0; i < N; i++) { b[row + i] = s * w; s += a[row + ((i + R + 1) & m)] - a[row + ((i - R) & m)]; }
    }
    acc.fill(0);                                        // down the columns: each column's running sum kept, a row at a time
    for (let d = -R; d <= R; d++) { const row = (d & m) * N; for (let i = 0; i < N; i++) acc[i] += b[row + i]; }
    for (let j = 0; j < N; j++) {
      const row = j * N, add = ((j + R + 1) & m) * N, sub = ((j - R) & m) * N;
      for (let i = 0; i < N; i++) { a[row + i] = acc[i] * w; acc[i] += b[add + i] - b[sub + i]; }
    }
  }
  return a;
}
export function basinList(ctx, landing, F, keep, raised = [], kind = 'meadow', name = 'basins', others = [], low = basinLow(ctx)) {
  const { N, P, T, H, seed } = ctx, R = rng(subSeed(seed, name)), wrap = (d) => d - P * Math.round(d / P), list = [], out = basinShape(seed);
  const want = F.count[0] + Math.floor(R() * (F.count[1] - F.count[0] + 1)), uneven = BASIN.uneven[kind] || 18, bed = F.basin === 'bed';
  // (a dry bed keeps the land round it, out to CUP.past past its bank, clear of the others, so none cuts into another's)
  const free = (x, z, reach) => {
    if (Math.hypot(wrap(x - landing.x), wrap(z - landing.z)) < keep + reach) return false;
    for (const f of raised) if (Math.hypot(wrap(x - f.x), wrap(z - f.z)) < reach + f.reach * 0.62 + 10) return false;
    for (const b of list.concat(others)) if (Math.hypot(wrap(x - b.x), wrap(z - b.z)) < reach + b.reach + (bed ? CUP.past : 0)) return false;
    return true;
  };
  // (A DRY BED ONLY IN LOW GROUND, the land rising round it on all sides (CUP): at the level the stamp will give it, its
  // whole bank's lowest less `under`; if not so there, sunk a little at a time as far as CUP.sink and the hillside it would
  // cut (`uneven`) allow; if still not, not made there)
  const lowGround = (b, top) => {
    const low = bankLow(ctx, b, out); if (top - low > uneven) return false;
    const lev = Math.min(b.level, low - BASIN.under);
    const test = lowGroundTest(ctx, b, out);
    for (let sk = 0; sk <= CUP.sink + 1e-6 && top - (lev - sk) <= uneven + BASIN.under; sk += CUP.sinkStep) if (test(lev - sk)) { b.level = lev - sk; if (sk > 0) b.sunk = sk; return true; }
    return false;
  };
  // (SOME ROUND THE LANDING PLACE, in sight from over it (the game's maker, 2026-12-01: "I would hope that the worlds unique
  // features would be scattered around and impossible to miss as you are flying to the landing zone and landing"): after
  // the one in sight, up to AROUND.most more of the world's number (no more than it has), one in each of as many sectors
  // round the landing place (not the one already holding one), from just past its keep out AROUND.out metres further, each
  // seen from where the autopilot comes down over the pad (SETDOWN.over, 40 m over it); the rest anywhere, as before)
  const seenOver = (b) => {
    const ex = landing.x, ey = landing.y + AROUND.over, ez = landing.z, dx = wrap(b.x - ex), dz = wrap(b.z - ez), d = Math.hypot(dx, dz);
    for (const f of [0, -0.6]) {
      const D = d + b.r * f, n = Math.ceil(D / 4); let ok = true;
      for (let i = 1; i < n && ok; i++) { const t = i / n; if (sampleAt(H, N, P, ex + dx / d * D * t, ez + dz / d * D * t) > ey + (b.level + 0.5 - ey) * t - 0.5) ok = false; }
      if (ok) return true;
    }
    return false;
  };
  const around = () => {
    const n = Math.min(AROUND.most, want - 1), R2 = rng(subSeed(seed, name + ' around')), a0 = R2() * Math.PI * 2, arc = Math.PI * 2 / n;
    const sector = (x, z) => Math.floor((((Math.atan2(wrap(z - landing.z), wrap(x - landing.x)) - a0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / arc);
    for (let q = 0; q < n && list.length < want; q++) {
      if (list.some((b) => sector(b.x, b.z) === q)) continue;
      for (let t = 0; t < AROUND.tries; t++) {
        const sz = F.r[1] > WATER_SEEN.small ? AROUND.sizeBig : AROUND.size, r = F.r[0] + (F.r[1] - F.r[0]) * (sz[0] + sz[1] * R2()), edge = Math.max(BASIN.edge[0], r * BASIN.edge[1]), reach = r * (1 + BASIN.warp * 1.6 + BASIN.bite) + edge, turn = R2() * Math.PI * 2;
        const a = a0 + (q + R2()) * arc, dd = keep + reach + 10 + AROUND.out * R2();
        let x = landing.x + Math.cos(a) * dd, z = landing.z + Math.sin(a) * dd;
        for (let s = 0; s < BASIN.slide; s++) { let best = sampleAt(low, N, P, x, z), bx = x, bz = z; for (let k = 0; k < 8; k++) { const xx = x + Math.cos(k * 0.785) * r * 0.5, zz = z + Math.sin(k * 0.785) * r * 0.5, h = sampleAt(low, N, P, xx, zz); if (h < best) { best = h; bx = xx; bz = zz; } } x = bx; z = bz; }
        if (sector(x, z) !== q || !free(x, z, reach)) continue;
        let rim = Infinity, top = -Infinity;
        for (let k = 0; k < 32; k++) { const c = Math.cos(k * 0.19635), s = Math.sin(k * 0.19635); for (const f of [1.0, 1.25, 1.5]) { const h = sampleAt(H, N, P, x + c * r * f, z + s * r * f); rim = Math.min(rim, h); if (f === 1.0) top = Math.max(top, h); } }
        if (top - rim > uneven) continue;
        const b = { type: F.basin, x: wrap(x), z: wrap(z), r, edge, reach, level: rim - BASIN.under, depth: F.depth || 0, turn };
        if (!seenOver(b)) continue;
        // (a bed: "with hills and varied terrain around them", the land 30 m past its bank on average `hills` metres over it,
        // as the others are first looked for, then in low ground)
        if (bed) { let ring = 0; for (let k = 0; k < 24; k++) ring += sampleAt(H, N, P, x + Math.cos(k * 0.2618) * (reach + 30), z + Math.sin(k * 0.2618) * (reach + 30)); if (ring / 24 - b.level < AROUND.hills || !lowGround(b, top)) continue; }
        else { const lo = bankLow(ctx, b, out); if (top - lo > uneven) continue; b.level = Math.min(b.level, lo - BASIN.under); }
        if (!seenOver(b)) continue;
        list.push(b); break;
      }
    }
  };
  let fallback = null, nearBest = null, aroundDone = false; const spare = [];
  // (a dry-bed world short of its least number of beds in low ground looks on a while longer)
  for (let t = 0; (t < BASIN.tries || (bed && list.length < F.count[0] && t < BASIN.tries * 2)) && list.length < want; t++) {
    // (the water in sight, the best of the first tries, goes in first: the rest keep clear of it)
    if (t === NEAR_TRIES && nearBest) { nearBest.b.view = true; nearBest.b.seen = nearBest.score > 1; list.push(nearBest.b); }
    if (!aroundDone && (list.length > 0 || t >= NEAR_TRIES)) { aroundDone = true; around(); if (list.length >= want) break; }
    const near = list.length === 0 && t < NEAR_TRIES, a = R() * Math.PI * 2, dd = BASIN.show[0] + (BASIN.show[1] - BASIN.show[0]) * R();
    let x = near ? landing.x + Math.cos(a) * dd : (R() - 0.5) * P, z = near ? landing.z + Math.sin(a) * dd : (R() - 0.5) * P;
    // (a pond or pool in sight of the landing place among the biggest of its world's, so it shows from there: PLANETS 3
    // ruling 8; not a lake, already big, which would then find no room near the landing place)
    const r = F.r[0] + (F.r[1] - F.r[0]) * (near && F.basin === 'lake' && F.r[1] <= WATER_SEEN.small ? 0.75 + 0.25 * R() : Math.pow(R(), 1.5)), edge = Math.max(BASIN.edge[0], r * BASIN.edge[1]), reach = r * (1 + BASIN.warp * 1.6 + BASIN.bite) + edge, turn = R() * Math.PI * 2;
    // (slid downhill a few steps, so it settles in a hollow)
    for (let s = 0; s < BASIN.slide; s++) { let best = sampleAt(low, N, P, x, z), bx = x, bz = z; for (let q = 0; q < 8; q++) { const xx = x + Math.cos(q * 0.785) * r * 0.5, zz = z + Math.sin(q * 0.785) * r * 0.5, h = sampleAt(low, N, P, xx, zz); if (h < best) { best = h; bx = xx; bz = zz; } } x = bx; z = bz; }
    if (near && Math.hypot(wrap(x - landing.x), wrap(z - landing.z)) > BASIN.show[1] + 100) continue;
    if (!free(x, z, reach)) continue;
    // its level: the lowest of the land just outside its ragged outline, a little under that; not across a hillside
    let rim = Infinity, top = -Infinity;
    for (let q = 0; q < 32; q++) { const c = Math.cos(q * 0.19635), s = Math.sin(q * 0.19635); for (const f of [1.0, 1.25, 1.5]) { const h = sampleAt(H, N, P, x + c * r * f, z + s * r * f); rim = Math.min(rim, h); if (f === 1.0) top = Math.max(top, h); } }
    if (top - rim > uneven) continue;
    // (its whole bank reaches further, out to its outer edge, a small pond's 2.5 to 4.5 times its middle's size: the stamp
    // takes its level down to the lowest land on it (stampBasins); one whose bank reaches down a drop, so far that would
    // cut it deeper into the land than a hillside may, is not made there: read only where it would be taken)
    const steep = () => top - bankLow(ctx, { x, z, r, edge, reach }, out) > uneven;
    // ("with hills and varied terrain around them": the land 30 m past its bank on average at least `hills` metres over it;
    // short of enough such places, the best of the rest)
    let ring = 0; for (let q = 0; q < 24; q++) ring += sampleAt(H, N, P, x + Math.cos(q * 0.2618) * (reach + 30), z + Math.sin(q * 0.2618) * (reach + 30)); ring = ring / 24 - (rim - BASIN.under);
    const b0 = { type: F.basin, x: wrap(x), z: wrap(z), r, edge, reach, level: rim - BASIN.under, depth: F.depth || 0, turn, ring, top };
    if (ring < BASIN.hills && !near) { if ((!spare.length || spare[0].ring < ring) && !steep()) spare.unshift(b0); continue; }
    const b = { type: F.basin, x: wrap(x), z: wrap(z), r, edge, reach, level: rim - BASIN.under, depth: F.depth || 0, turn };
    // (the one in sight of the landing place: lower than it where the land allows)
    // (THE WATER's, PLANETS 3 ruling 8: of all the places tried, the one she looks down onto most steeply from beside the
    // ship with no land between, so its water shows over the plants on its near shore)
    if (near && F.basin === 'lake') {
      // (in sight: the most steeply looked down onto, the nearer the better; none in sight: the one nearest her own
      // level a little below it, on her own step of the land, not down a canyon or behind a hill's shoulder)
      const d = Math.hypot(wrap(b.x - landing.x), wrap(b.z - landing.z));
      const scoreAt = () => { const drop = landing.y - b.level; return seenFrom(H, N, P, landing, b, out) ? 2 + Math.min(0.15, drop / Math.max(1, d - b.r)) - d / 4000 : -Math.abs(drop - 3) / 20 - d / 4000; };
      // (one that would be the best is scored again at the level the stamp will give it, its whole bank's lowest, so
      // the one in sight is in sight at its own level)
      if (!nearBest || scoreAt() > nearBest.score) {
        const low = bankLow(ctx, { x, z, r, edge, reach }, out);
        if (top - low <= uneven) { b.level = Math.min(b.level, low - BASIN.under); const score = scoreAt(); if (!nearBest || score > nearBest.score) nearBest = { b, score }; }
      }
      continue;
    }
    if (bed && !lowGround(b, top)) continue;
    if (near && b.level > landing.y - 2) { if (!fallback && !steep()) fallback = b; continue; }
    if (steep()) continue;
    list.push(b);
  }
  if (nearBest && !list.includes(nearBest.b)) { nearBest.b.view = true; nearBest.b.seen = nearBest.score > 1; list.unshift(nearBest.b); }
  // (no place near enough would take one: the nearest is the one in sight)
  if (F.basin === 'lake' && !nearBest && list.length) list.reduce((a, b) => (Math.hypot(wrap(b.x - landing.x), wrap(b.z - landing.z)) < Math.hypot(wrap(a.x - landing.x), wrap(a.z - landing.z)) ? b : a)).view = true;
  for (const b of spare) if (list.length < Math.max(F.count[0], 1) && free(b.x, b.z, b.reach) && (!bed || lowGround(b, b.top))) list.push(b);
  if (!list.length && fallback) list.push(fallback);
  else if (fallback && list.length < want && free(fallback.x, fallback.z, fallback.reach)) list.push(fallback);
  return list;
}
// (the water in sight of the landing place: the line from her eye to some of its water (its near half, its middle or
// its far half) clears the land by `over` metres up to its near shore (its bank as the stamp leaves it); on its near shore, in a wedge `wedge` radians either side
// of the line to the landing place and out to `bank` metres past its shore, no plant taller than `low` metres, so its
// own ring of plants does not hide it: src/planet/land.js kneeCap)
export const WATER_SEEN = { over: 0.3, wedge: 0.6, bank: 16, low: 0.7, small: 30 };
// (whether some of the water is in sight from her eye beside the ship: the land, before its plants and trees, not in the way)
// (the line carried on over the water's own bank to its near shore, the bank read as the stamp will leave it, eased down
// toward the level (stampBasins): stopped at the bank's outer edge, the third reader found 11 of 26 Pond meadow ponds
// chosen as in sight showing no water, their near bank in the way, rigs/review-1130d/REVIEW.md 3)
export const SEEN_STEPS = 96;
function seenFrom(H, N, P, L, b, out) {
  const wrap = (d) => d - P * Math.round(d / P), dx = wrap(b.x - L.x), dz = wrap(b.z - L.z), d = Math.hypot(dx, dz), y0 = L.y + 1.7;
  if (b.level > y0 - 0.5) return false;      // (water is seen from above it)
  const uv = (q) => (((q + P / 2) / P) % 1 + 1) % 1;
  for (const f of [-0.5, 0, 0.5]) {
    const D = d + b.r * f; let ok = true;
    for (let i = 1; i < SEEN_STEPS && ok; i++) {
      const t = i / SEEN_STEPS, y = y0 + (b.level - y0) * t, px = L.x + dx / d * D * t, pz = L.z + dz / d * D * t, ex = wrap(px - b.x), ez = wrap(pz - b.z);
      const e = ex * ex + ez * ez > b.reach * b.reach ? Infinity : out(b, ex, ez, uv(px), uv(pz));
      if (e <= 0) break;                     // (at its near shore: the water is in sight from here on)
      let g = sampleAt(H, N, P, px, pz);
      if (e <= b.edge) { const s = e / b.edge, w = 1 - s * s * (3 - 2 * s); g = Math.max(b.level, b.level + (g - b.level) * (1 - w)); }
      if (g > y - WATER_SEEN.over) ok = false;
    }
    if (ok) return true;
  }
  return false;
}
// a bed's outline: how far a point is outside it (metres; under 0 inside), its ragged edge from slow noise turned by
// the bed's own number
export function basinShape(seed) {
  const { wu, wv, bite } = basinNoise(seed);
  return (b, x, z, u, v) => outside(b, x, z, wu(u, v), wv(u, v), bite(u, v));
}
// the lowest land over a basin's bank (its samples from its ragged outline out to its bank's outer edge)
function bankLow(ctx, b, out) {
  const { N, P, T, H } = ctx, m = N - 1, n = Math.ceil(b.reach / T), ci = Math.round((b.x + P / 2) / T), cj = Math.round((b.z + P / 2) / T);
  let low = Infinity;
  for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
    const ii = (ci + di) & m, jj = (cj + dj) & m, k = jj * N + ii;
    if (H[k] >= low) continue;
    const x = (ci + di) * T - P / 2 - b.x, z = (cj + dj) * T - P / 2 - b.z;
    if (Math.hypot(x, z) > b.reach) continue;
    const e = out(b, x, z, ii / N, jj / N);
    if (e > 0 && e <= b.edge) low = H[k];
  }
  return low;
}
// (the outlines' slow noise, made once for a seed and kept: made again for every place a bed was tried in low ground, it was
// a quarter of a dry-bed world's land time over main's)
let noiseKept = null;
const basinNoise = (seed) => {
  if (noiseKept && noiseKept.seed === seed) return noiseKept.noise;
  noiseKept = { seed, noise: { wu: fbm({ cells: 22, n: 3, seed: subSeed(seed, 'bed wu') }), wv: fbm({ cells: 22, n: 3, seed: subSeed(seed, 'bed wv') }), bite: fbm({ cells: 70, n: 2, seed: subSeed(seed, 'bed bite') }) } };
  return noiseKept.noise;
};
const outside = (b, x, z, nu, nv, nb) => { const A = b.r * BASIN.warp * 1.6 * (b.warp ?? 1); return Math.hypot(x + nu * A, z + nv * A) - b.r * (1 + BASIN.bite * nb); };
// stamp them into the heights; ctx.bedE: how far outside the nearest outline each sample is (metres, under 0 inside;
// 1e9 far from any); a lake's bowl under its level (at most `depth`, shallow by its shore)
// (each one's level first taken down to the lowest land over its whole bank, out to the bank's outer edge, less `under`:
// the circles basinList reads reach 1.5 times its middle's size, a small pond's bank 2.5 to 4.5, and where the land fell
// away past them the bank was held up to the level, a small dam; not the bed under the landing place, at its own level)
export function stampBasins(ctx, list) {
  const { N, P, T, H, seed } = ctx, m = N - 1, out = basinShape(seed);
  ctx.bedE = ctx.bedE || new Float32Array(N * N).fill(1e9);
  for (const b of list) {
    const n = Math.ceil(b.reach / T), ci = Math.round((b.x + P / 2) / T), cj = Math.round((b.z + P / 2) / T), ks = new Int32Array((2 * n + 1) ** 2), es = new Float32Array(ks.length);
    let low = Infinity, c = 0;
    for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
      const ii = (ci + di) & m, jj = (cj + dj) & m, k = jj * N + ii, x = (ci + di) * T - P / 2 - b.x, z = (cj + dj) * T - P / 2 - b.z;
      if (Math.hypot(x, z) > b.reach) continue;
      const e = out(b, x, z, ii / N, jj / N);
      if (e > b.edge) continue;
      ks[c] = k; es[c++] = e; if (e > 0 && H[k] < low) low = H[k];
    }
    if (!b.landing && low - BASIN.under < b.level) b.level = low - BASIN.under;
    for (let q = 0; q < c; q++) {
      const k = ks[q], e = es[q];
      H[k] = stampedHeight(b, H[k], e);
      if (e < ctx.bedE[k]) ctx.bedE[k] = e;
    }
  }
}
// a sample's height once a basin is stamped over it: h the land there, e how far outside its outline the sample is
// (inside: its level, or a lake's bowl under it; over its bank the land eased back to itself, never under the level)
export function stampedHeight(b, h, e) {
  if (e <= 0) return b.level - (b.depth ? Math.min(b.depth, LAKE.deepest) * smooth(0, LAKE.bowl, -e) : 0);
  const t = e / b.edge, w = 1 - t * t * (3 - 2 * t), eased = b.level + (h - b.level) * (1 - w);
  // (the bed under the landing place: its level is the landing place's, not the land's lowest round it, so its bank
  // eases toward the land both ways; where the land falls away it is lifted no more than the bed may fill
  // (LANDING_BED.fill), less and less out to the bank's edge: held up to the level, the bank was a flat shelf
  // ending in a new cliff, up to 74 m)
  return !b.landing ? Math.max(b.level, eased) : h < b.level ? h + w * Math.min(b.level - h, LANDING_BED.fill) : eased;
}

// ── THE DRY BEDS ONLY IN LOW GROUND (the game's maker, 2026-12-01, of the bed under the landing place on high ground: "I
// think it's fine if the rescue site sits on the top of a cliff sometimes. But, I think it only makes sense to have a
// "dry lake bed" in the low areas where water would have accumulated and then dried out"): a bed lies where the land
// rises round it on all sides. Along `bearings` ways out from its middle, from its ragged outline over its bank and
// `past` metres beyond, the land must rise `rise` metres over its level before it ever falls `tol` under it (else water
// would have run out that way). A bed that is not so where it would lie is sunk deeper (`sinkStep` at a time, at most
// `sink` metres), else not made there; the bed under the landing place (its level the landing place's) is made only where
// the landing place is low ground so, and elsewhere the ship sets down on the plain level ground
export const CUP = { bearings: 24, step: 2, past: 40, rise: 1, tol: 0.3, sink: 3, sinkStep: 0.5 };
// the least the land rises over a bed's level on its bearings before it falls `tol` under it (metres; `rise` or more: the
// bed is in low ground). at(x, z): the land's height; eAt(x, z): how far outside its outline a point is. all: every
// bearing walked to its end (to measure; otherwise it stops at the first bearing that fails)
export function cupOf(at, eAt, b, all = false) {
  let worst = Infinity;
  for (let q = 0; q < CUP.bearings; q++) {
    const a = q * 2 * Math.PI / CUP.bearings, c = Math.cos(a), s = Math.sin(a); let top = -CUP.tol;
    // (out to CUP.past past its reach, the furthest its bank can go; within its reach only the outline is asked where a point is)
    for (let d = b.r * 0.5; d <= b.reach + CUP.past; d += CUP.step) {
      const x = b.x + c * d, z = b.z + s * d;
      if (d <= b.reach && eAt(x, z) <= 0) continue;
      const h = at(x, z) - b.level;
      if (h < -CUP.tol) break;
      if (h > top) top = h;
      if (top >= CUP.rise && !all) break;
    }
    if (top < worst) worst = top;
    if (worst < CUP.rise && !all) return worst;
  }
  return worst;
}
// how far outside a bed's outline a point is, read as the stamp reads it
export function outlineAt(seed, b, P = WIDTH) {
  const out = basinShape(seed), wrap = (d) => d - P * Math.round(d / P), uv = (q) => (((q + P / 2) / P) % 1 + 1) % 1;
  return (x, z) => out(b, wrap(x - b.x), wrap(z - b.z), uv(x), uv(z));
}
// THE LAND ROUND A BED AS IT WILL BE ONCE STAMPED, before it is, for any level it might be given (each sample as
// stampBasins will leave it, read between the samples as heightAt reads the finished land): what it asks of the outline
// worked out once and kept, so trying it a little deeper costs little. Returns level -> in low ground (CUP)?
function lowGroundTest(ctx, b, out) {
  const { N, P, T, H } = ctx, m = N - 1, eAt = outlineAt(ctx.seed, b, P), eK = new Map(), rays = [];
  const sampleE = (i, j) => { const k = (j & m) * N + (i & m); let e = eK.get(k); if (e === undefined) { const x = i * T - P / 2 - b.x, z = j * T - P / 2 - b.z; e = x * x + z * z > b.reach * b.reach ? Infinity : out(b, x, z, (i & m) / N, (j & m) / N); eK.set(k, e); } return e; };
  // (the points along each bearing, made as they are first walked: their four samples, how far outside the outline each is)
  const point = (q, n) => {
    const R = rays[q] || (rays[q] = { pts: [], d: b.r * 0.5, end: false });
    while (R.pts.length <= n && !R.end) {
      const d = R.d, a = q * 2 * Math.PI / CUP.bearings, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; R.d += CUP.step;
      if (d > b.reach + CUP.past) { R.end = true; break; }
      // (as cupOf walks: inside its outline, nothing; on its bank, its four samples as the stamp will leave them; past it,
      // the land as it is)
      const e = d <= b.reach ? eAt(x, z) : Infinity; if (e <= 0) continue;
      const fx = (x + P / 2) / T, fz = (z + P / 2) / T, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
      const near = e <= b.edge + 3, E = (ii, jj) => (near ? sampleE(ii, jj) : Infinity);
      R.pts.push([[(j & m) * N + (i & m), E(i, j), (1 - tx) * (1 - tz)], [(j & m) * N + ((i + 1) & m), E(i + 1, j), tx * (1 - tz)], [((j + 1) & m) * N + (i & m), E(i, j + 1), (1 - tx) * tz], [((j + 1) & m) * N + ((i + 1) & m), E(i + 1, j + 1), tx * tz]]);
    }
    return R.pts[n];
  };
  // (the bearings walked lowest land first, where water would run out if anywhere: a bed not in low ground is found so soonest)
  const ways = Array.from({ length: CUP.bearings }, (_, q) => [q, sampleAt(H, N, P, b.x + Math.cos(q * 2 * Math.PI / CUP.bearings) * b.reach, b.z + Math.sin(q * 2 * Math.PI / CUP.bearings) * b.reach)]).sort((p, q) => p[1] - q[1] || p[0] - q[0]).map((w) => w[0]);
  return (level) => {
    const bb = { ...b, level };
    for (const q of ways) {
      let top = -CUP.tol;
      for (let n = 0; ; n++) {
        const pt = point(q, n); if (!pt) break;
        let h = 0; for (const [k, e, w] of pt) h += w * (e > b.edge ? H[k] : Math.fround(stampedHeight(bb, H[k], e)));
        h -= level; if (h < -CUP.tol) break; if (h > top) top = h; if (top >= CUP.rise) break;
      }
      if (top < CUP.rise) return false;
    }
    return true;
  };
}
// is a bed (at its level as it would be stamped) in low ground on the land as it is now?
export function inLowGround(ctx, b, out = basinShape(ctx.seed)) { return lowGroundTest(ctx, b, out)(b.level); }
export const basinMark = (e) => (e > BASIN.mark ? 0 : e > 0 ? 0.75 * (1 - e / BASIN.mark) : 0.75 + 0.25 * Math.min(1, -e / BASIN.rim));
// and back: how far outside the nearest outline a mark says a point is (metres, under 0 inside; BASIN.mark where the mark
// is 0, -BASIN.rim or less where it is 1)
export const markEdge = (m) => (m <= 0 ? BASIN.mark : m < 0.75 ? BASIN.mark * (1 - m / 0.75) : -BASIN.rim * Math.min(1, (m - 0.75) / 0.25));

// WHERE A PLANT MAY STAND by the water (PLANETS 3 ruling 8: "No pod, wreck, walk, tree, plant or rock in water", and "The
// plant sheet's own cattails and marsh marigolds ring the ponds"): 'no' on a dry bed or in the water and its first
// `from` metres; 'shore' from there to `to` metres out, where the world's own shore plants (cattails, marsh marigolds:
// `plants`, by their place in kinds.js PLANTS) stand most (`share` of them); elsewhere 'dry', as before
export const SHORE = { from: 0.3, to: 2.8, share: 0.8, plants: [12, 15] };
export function plantSpot(land, x, z) {
  if (!land.MK) return 'dry';
  if (!land.lakes || !land.lakes.length) return land.basinAt(x, z) > 0.4 ? 'no' : 'dry';
  if (land.waterAt(x, z) > land.heightAt(x, z) - 0.02) return 'no';
  const e = land.edgeAt(x, z);
  return e < SHORE.from ? 'no' : e < SHORE.to ? 'shore' : 'dry';
}

// THE BED UNDER THE LANDING PLACE (the game's maker, 2026-11-30, asked whether the ship should land on a dry lake bed on
// the dry-bed worlds: "Its fine if the ship lands in a dry lake bed, seems like a good spot."): a bed round the landing
// place at its own level (its middle where it was), big enough for the ship, the wreck and the pods (`r` metres, its
// outline wandering less than the others'), made smaller where it would have to cut a cliff or a hill more than `cut`
// metres or fill a hollow more than `fill` (never moving a mesa or a spire: they stand beyond `keep`); on a meadow, low
// hills raised round it where the land is lower, with gaps, so the land rises round it in view all round.
export const LANDING_BED = { r: { meadow: 72, canyon: 68 }, least: 36, step: 4, warp: 0.35, cut: { meadow: 9, canyon: 5 }, fill: 1.5, hills: { meadow: [5, 11], canyon: [4, 9] }, hillsFrom: 6, hillsTo: 60 };
// (whether the landing place could be low ground for a bed of any size it may have: a quick look at the land as it is,
// before the bed is sized. On some bearing, if nowhere from the smallest bed's middle half out to the end of its cup the
// land stands CUP.rise over the level, and past the biggest bed's outline within that the land lies further under the
// level than the bank could lift it (LANDING_BED.fill) and CUP.tol more, the cup fails for every size: not so, no bed)
export function mayBeLow(ctx, landing, kind = 'meadow') {
  const { N, P, H } = ctx, rBig = LANDING_BED.r[kind] || 70, rSmall = LANDING_BED.least, grow = 1 + BASIN.warp * 1.6 * LANDING_BED.warp + BASIN.bite;
  const outBig = rBig * grow, end = rSmall * grow + Math.max(BASIN.edge[0], rSmall * BASIN.edge[1]) + CUP.past, lo = landing.y - CUP.tol - LANDING_BED.fill;
  for (let q = 0; q < CUP.bearings; q++) {
    const a = q * 2 * Math.PI / CUP.bearings, c = Math.cos(a), s = Math.sin(a); let rises = false, falls = false;
    for (let d = rSmall * 0.5; d <= end; d += CUP.step) { const h = sampleAt(H, N, P, landing.x + c * d, landing.z + s * d); if (h >= landing.y + CUP.rise) { rises = true; break; } if (d > outBig && h < lo) falls = true; }
    if (!rises && falls) return false;
  }
  return true;
}
export function landingBed(ctx, landing, kind = 'meadow') {
  const { N, P, T, H, seed } = ctx, m = N - 1, R = rng(subSeed(seed, 'landing bed')), { wu, wv, bite } = basinNoise(seed);
  const turn = R() * Math.PI * 2, cut = LANDING_BED.cut[kind] ?? 6, ci = Math.round((landing.x + P / 2) / T), cj = Math.round((landing.z + P / 2) / T);
  let r = LANDING_BED.r[kind] || 70, shrunk = false;
  // (the samples that would cut or fill too much, with their outline's wander, worked out once)
  const bad = [], n = Math.ceil(r * 1.6 / T);
  for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
    const ii = (ci + di) & m, jj = (cj + dj) & m, k = jj * N + ii;
    if (H[k] > landing.y + cut || H[k] < landing.y - LANDING_BED.fill) { const u = ii / N, v = jj / N; bad.push([di * T, dj * T, wu(u, v), wv(u, v), bite(u, v)]); }
  }
  for (; r >= LANDING_BED.least; r -= LANDING_BED.step) {
    const b = { r, warp: LANDING_BED.warp };
    if (!bad.some(([x, z, a, c, d]) => outside(b, x, z, a, c, d) <= 0)) break;
    shrunk = true;
  }
  r = Math.max(r, LANDING_BED.least);
  const edge = Math.max(BASIN.edge[0], r * BASIN.edge[1]);
  const [h0, h1] = LANDING_BED.hills[kind] || [0, 0];
  return { type: 'bed', x: landing.x, z: landing.z, r, edge, reach: r * (1 + BASIN.warp * 1.6 * LANDING_BED.warp + BASIN.bite) + edge, level: landing.y, depth: 0, turn, warp: LANDING_BED.warp, landing: true, shrunk, hills: h1 > 0 ? h0 + (h1 - h0) * R() : 0 };
}
// the low hills round the bed under the landing place: raised only where the land is lower than they are, in two to four
// humps round it (a slow wave round the circle), from the bank outward
// (a hill dies out before a drop rather than standing on its lip (the third reader, rigs/review-1130d/REVIEW.md 2: raised by
// each sample's own height alone, a sample at a drop's lip took nearly a whole hill and its neighbour over the edge none, a
// cliff made up to 10 m taller): how much hill a sample may take is the least of it within `fade` metres round, softened
// over `fade` more, so it eases out over 8 to 16 m before the land falls away)
export const HILLS_FADE = 8;
export function raiseHills(ctx, b) {
  if (!b.hills) return;
  const { N, P, T, H, seed } = ctx, m = N - 1, out = basinShape(seed), R = rng(subSeed(seed, 'bed hills')), a1 = R() * 6.283, a2 = R() * 6.283, k2 = 2 + Math.floor(R() * 2);
  const from = b.edge + LANDING_BED.hillsFrom, to = b.edge + LANDING_BED.hillsTo, n = Math.ceil((b.reach + to) / T), ci = Math.round((b.x + P / 2) / T), cj = Math.round((b.z + P / 2) / T);
  // (how much each sample of the window may take: 1 on land within a little of the bed's level, none under it; the least
  // of that within `r` samples along the rows, then down the columns; then softened by a box `r` samples each way)
  const W2 = 2 * n + 1, r = Math.round(HILLS_FADE / T), may = new Float32Array(W2 * W2), tmp = new Float32Array(W2 * W2), cl = (v) => Math.min(W2 - 1, Math.max(0, v));
  for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) may[(dj + n) * W2 + di + n] = smooth(b.level - 2, b.level, H[((cj + dj) & m) * N + ((ci + di) & m)]);
  for (let y = 0; y < W2; y++) for (let x = 0; x < W2; x++) { let v = 1; for (let q = -r; q <= r; q++) v = Math.min(v, may[y * W2 + cl(x + q)]); tmp[y * W2 + x] = v; }
  for (let y = 0; y < W2; y++) for (let x = 0; x < W2; x++) { let v = 1; for (let q = -r; q <= r; q++) v = Math.min(v, tmp[cl(y + q) * W2 + x]); may[y * W2 + x] = v; }
  for (let y = 0; y < W2; y++) for (let x = 0; x < W2; x++) { let v = 0; for (let q = -r; q <= r; q++) v += may[y * W2 + cl(x + q)]; tmp[y * W2 + x] = v / (2 * r + 1); }
  for (let y = 0; y < W2; y++) for (let x = 0; x < W2; x++) { let v = 0; for (let q = -r; q <= r; q++) v += tmp[cl(y + q) * W2 + x]; may[y * W2 + x] = v / (2 * r + 1); }
  // (the samples whose outline distance cannot be between `from` and `to` passed by before the outline is worked out: the
  // outline's noise is never more than 1 each way (src/planet/noise.js gradNoise), so `e` is within the warp's and the bite's
  // reach of the distance from the middle less the bed's size; the same samples raised as when every one was worked out)
  const A = b.r * BASIN.warp * 1.6 * (b.warp ?? 1) * Math.SQRT2 + 0.01, dIn = from + b.r * (1 - BASIN.bite) - A, dOut = to + b.r * (1 + BASIN.bite) + A;
  for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
    const x = di * T, z = dj * T, d = Math.hypot(x, z);
    if (d < dIn || d > dOut) continue;
    const ii = (ci + di) & m, jj = (cj + dj) & m, k = jj * N + ii, e = out(b, x, z, ii / N, jj / N);
    if (e < from || e > to) continue;
    const t = (e - from) / (to - from), bump = Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 2 * (1 - smooth(0.8, 1, t)), a = Math.atan2(z, x);
    const gaps = smooth(-0.3, 0.6, 0.6 * Math.cos(k2 * a + a1) + 0.4 * Math.cos((k2 + 1) * a + a2));
    const top = b.level + b.hills * bump * gaps;
    // (never filling a drop: only on land within a little of the bed's level, so a step's cliff stays a cliff, and eased
    // out before the drop's lip)
    const w = Math.min(may[(dj + n) * W2 + di + n], smooth(b.level - 2, b.level, H[k]));
    if (top > H[k] && w > 0) H[k] = H[k] + (top - H[k]) * w;
  }
}
