// A PLANET'S GROUND, made by the game from a seed: the same seed always makes the same ground, a new seed a new one.
// The game's maker chose it for the medical and the exploring runs (2026-11-20, MIS-1 C and MIS-2 C: "The planet's
// ground first for both", "A different one each run, made by the game"). Plain numbers, no THREE: the tests run it in
// node, and the picture of it is src/planet/ground.js.
//
//   const land = makeLand(seed, { kind })     kind: an id from src/planet/kinds.js, or none for the seed's own
//   land.heightAt(x, z)      the ground's height (metres) at any point, as the ground is drawn
//   land.normalAt(x, z)      which way the ground faces there, [x, y, z]
//   land.slopeAt(x, z)       how steep it is there, degrees
//   land.landing             THE LANDING PLACE: { x, z, y, flat, edge }: level ground within `flat` metres of its
//                            middle (a ship and the people walking out of it), easing back into the land by `edge`
//   land.H                   the heights, N x N samples across WIDTH metres (Float32Array)
//   land.NM, land.EX         what the ground is, for its picture (Uint8Array N x N x 4): NM which way it faces (x, z)
//                            and how rocky and how bright; EX how much grows there, the landing place, and how much
//                            of the ground the trees' crowns cover there (as it looks from afar), and how much of a
//                            mesa's or spire's rock it is (src/planet/shapes.js raise)
//   land.raised              THE RAISED LAND: [{ type: 'mesa' | 'spire', x, z, r, h, reach }], each mesa and spire
//   land.trees              THE TREES, every one on the ground (it repeats, so they do too): TREE_STRIDE numbers each,
//                            x, y (where its trunk stands), z, its height (metres), which way it is turned, and which of
//                            its kind's trees it is (kind.cover.trees.kinds); a Float32Array, empty on the moon
//   land.familiar            Earth's colours this time (src/planet/kinds.js familiarOf)
//   land.cover               what stands on it: its kind's cover with the world's own plants and trees (kinds.js coverOf)
//   land.world, land.feature, land.look   WHICH WORLD it is (PLANETS 3, src/planet/kinds.js worldOf): its own name,
//                            ground, plants and trees, and what it gains (feature: { id, ...numbers }; null on the moon)
//   land.palette, land.kind, land.seed, land.ms (how long it took)
//
// THE SIZE: 2048 metres across, 1024 samples (one every 2 m), and it repeats past its edges, so it has no edge to
// fall off: the Miner's top speed (40 m/s) crosses it in 51 seconds and then carries on over it again.
// x and z run from -1024 to 1024 with the middle of the ground at 0, 0; y is up.
import { rng, subSeed, hash2 } from './noise.js';
import { blur, steepness, raisedList, raise, field, stackList, pick } from './shapes.js';
import { boulderField, BOULDERS, moundList, MOUND_STRIDE, basinList, basinLow, stampBasins, basinMark, markEdge, BASIN, landingBed, mayBeLow, raiseHills, inLowGround, CUP, WATER_SEEN } from './features.js';
import { KINDS, kindById, kindOf, familiarOf, TREES, worldOf, coverOf } from './kinds.js';

export const WIDTH = 2048, SAMPLES = 1024;
// THE SHIP SETS DOWN ON A DRY LAKE BED on the dry-bed worlds (the game's maker, 2026-11-30: "Its fine if the ship lands in
// a dry lake bed, seems like a good spot"): src/planet/features.js landingBed; only where the landing place is low ground
// (2026-12-01: "it only makes sense to have a "dry lake bed" in the low areas where water would have accumulated")
export const BED_UNDER_LANDING = true;
// what is new in the land this round (the short spires, the beds) stands no nearer the landing place than this (its
// outermost foot, metres): the land within 140 m of it is as it was (but for the bed under it on a dry-bed world)
export const KEEP_NEW = 142;
// THE WATER (PLANETS 3 ruling 8): the oasis pools' ring of plants (to `grow` metres past the shore) and of pines (`woods`
// metres out, as thick as `thick`)
export const WATER = { oasis: { grow: 24, woods: [5, 26], thick: 0.85 } };
export const LANDING = { flat: 32, edge: 52, within: 170 };   // metres: level out to `flat`, eased in over `edge` more; its middle no further than `within` from the ground's middle (plain ground; the other kinds: LANDING_FIND.wide)
// THE LANDING PLACE, ANYWHERE FLAT AND VARIED (the game's maker, 2026-12-02, asked where the ship should set down on the
// dry-bed worlds: "Anywhere that is flat. I'd prefer it if it wasn't always the same exact experience so I'd like to vary
// the landing zone"; and 2026-12-01: "I think it's fine if the rescue site sits on the top of a cliff sometimes"): the seed
// picks which kind of flat place, from those its world has, by LANDING_KINDS ([share, kind]), then the best of that kind:
//   plain  the most nearly level spot near the middle, as before (and the fallback where a world has none of the kind)
//   high   level ground standing over the land round it (LANDING_FIND.high metres over it on average, 110 to 160 m out):
//          a rise's top, a step's or a plateau's top, now and then at a cliff
//   low    level ground the land rises round (LANDING_FIND.low metres at least, 60 to 180 m out, before it ever falls a
//          metre under it) on all of 16 ways out but `open` of them (a valley's way out): a valley's or a hollow's floor
//   bed    (the dry-bed worlds only) a hollow's floor with the dry bed laid under the ship, the bed in low ground
//          (src/planet/features.js inLowGround): the LANDING_FIND.tries hollows rising most on their lowest side tried,
//          looked for every `bedStep` metres over the whole ground (`bedWide`), a hollow being rarer
//   level  (the moon) another level place in the sun: the land's spread under the ship no more than `levelFlat` metres and
//          round it `levelRoom`, at least `lit` of it in the sun, one of the `pickOf` sunniest picked by the seed. The
//          moon's low places, its craters' floors, lie in the shade of their rims under its low sun, and its high ones are
//          few, so its landing places are mostly its level plains, varied where
// The places looked at: every `step` metres out to `wide` from the ground's middle, level enough under the ship (the
// land's spread there no more than `level` metres; first nine samples, passed by where they differ by more than `quick`
// times that) and with room round it for the wreck and the pods (its spread 48 to 72 m out no more than `room` metres); on
// the moon only a sunny one (SUNNY), the best `sunny` looked at
// (the canyons have no low kind: their low ground is the canyons' narrow floors between the steps, too narrow to set down
// on with the wreck beside)
export const LANDING_KINDS = {
  meadowBed: [[0.3, 'plain'], [0.45, 'bed'], [0.25, 'high']],
  meadow: [[0.4, 'plain'], [0.3, 'low'], [0.3, 'high']],
  canyonBed: [[0.3, 'plain'], [0.4, 'bed'], [0.3, 'high']],
  canyon: [[0.5, 'plain'], [0.5, 'high']],
  moon: [[0.4, 'plain'], [0.35, 'level'], [0.25, 'high']],
};
export const LANDING_FIND = { wide: 420, step: 20, level: 1.6, room: 3, high: 2, low: 1.5, open: 2, tries: 5, sunny: 400, bedWide: 1000, bedStep: 40, pickOf: 8, levelFlat: 2.5, levelRoom: 4, lit: 0.75, quick: 5 };
// which kind of flat place a seed's landing place is asked to be (its own random numbers: nothing else drawn moves)
export function landingKind(seed, K, W = worldOf(seed, K)) {
  const bed = W.feature && W.feature.basin === 'bed', list = !K.air ? LANDING_KINDS.moon : K.id === 'canyon' ? (bed ? LANDING_KINDS.canyonBed : LANDING_KINDS.canyon) : (bed ? LANDING_KINDS.meadowBed : LANDING_KINDS.meadow);
  return pick(rng(subSeed(seed, 'landing kind')), list);
}
// the trees: numbers per tree in land.trees; how far past the landing place's level ground the nearest trunk stands
// (about a big tree's crown, so none hangs over it); the steepest ground one stands on (degrees)
export const TREE_STRIDE = 6, TREE_CLEAR = 10, TREE_STEEP = 32;
// THE LANDING PLACE NOT A BARE CLEARING (two critics: plants and rocks began 15 to 30 m away, a cleared stage): the
// small stones and the plants up to `tall` metres grow on it as anywhere, but for where the ship sets down (within `pad` metres of its
// middle) and what is kept clear under the wreck, the pods and the way to them (the full mark: src/planet/wreck.js); the cover reads it: src/planet/cover.js
export const CLEARING = { pad: 11, kept: 0.999, tall: 1.35, gaps: 0.15, least: 0.5, thin: 1.0, knee: 0.5, kneeIn: 22, kneeOut: 28, kneeWalk: 6, kneeWalkOut: 10, shrink: 0.34 };
// THE CAMERA'S OWN SPACE (round 3's critics: giant leaves filling a third of the screen where she first stands): within
// `kneeIn` metres of where the ship really set down (land.start; the planned spot until then) no plant taller than her
// knee (`knee` metres), easing back to the plants' own heights by `kneeOut`: the ramp's foot, her first steps and the
// camera swung behind and beside her there (src/chase.js: 2.6 m, 4.4 at its widest)
// (a plant too tall for where it stands grows shorter, down to `shrink` of its own height; less than that, none: cover.js)
// AND ALONG THE WALKS (land.walks: [ax, az, bx, bz] from the ramp's foot to each pod; round 4's own pictures: a tall
// plant filling the camera beside the walk to the pods): within `kneeWalk` metres of one, easing back by `kneeWalkOut`
export function kneeCap(land, x, z) {
  const P = land.width, S = land.start || land.landing; let d = Math.hypot(wrapD(x - S.x, P), wrapD(z - S.z, P)), dw = Infinity;
  for (const w of land.walks || []) {
    const ax = wrapD(x - w[0], P), az = wrapD(z - w[1], P), vx = w[2] - w[0], vz = w[3] - w[1], l = vx * vx + vz * vz || 1, u = Math.max(0, Math.min(1, (ax * vx + az * vz) / l));
    dw = Math.min(dw, Math.hypot(ax - u * vx, az - u * vz));
  }
  // (the walks' band scaled onto the circle's, so one easing serves both)
  d = Math.min(d, CLEARING.kneeIn + (dw - CLEARING.kneeWalk) * (CLEARING.kneeOut - CLEARING.kneeIn) / (CLEARING.kneeWalkOut - CLEARING.kneeWalk));
  if (d >= CLEARING.kneeOut) return viewCap(land, x, z);
  const t = Math.max(0, (d - CLEARING.kneeIn) / (CLEARING.kneeOut - CLEARING.kneeIn));
  return CLEARING.knee + t * t * 6;
}

// (THE WATER IN SIGHT of the landing place, PLANETS 3 ruling 8: on its near bank, toward the landing place, the plants no
// taller than WATER_SEEN.low, so its own ring of plants does not hide it from beside the ship)
function viewCap(land, x, z) {
  const b = land.view; if (!b) return Infinity;
  const P = land.width, dx = wrapD(x - b.x, P), dz = wrapD(z - b.z, P), d = Math.hypot(dx, dz); if (d > b.reach + WATER_SEEN.bank) return Infinity;
  const L = land.landing, lx = wrapD(L.x - b.x, P), lz = wrapD(L.z - b.z, P), c = (dx * lx + dz * lz) / (d * Math.hypot(lx, lz) || 1);
  if (c < Math.cos(WATER_SEEN.wedge) || land.edgeAt(x, z) < -1) return Infinity;
  return WATER_SEEN.low;
}
export function makeLand(seed, { kind = null, n = SAMPLES } = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  seed = Math.max(1, Math.floor(Math.abs(+seed) || 1));
  const K = (kind && kindById(kind)) || kindOf(seed);
  const N = n, P = WIDTH, T = P / N, H = new Float32Array(N * N);
  // (which world of its kind: known from the seed before the land is made, drawing nothing: src/planet/kinds.js worldOf)
  const W = worldOf(seed, K);
  const ctx = { N, P, T, H, seed, sun: K.air ? null : MOON_SUN, feature: W.feature, look: W.look };
  K.shape(ctx);

  // THE LANDING PLACE: a flat place of the kind the seed picks from those its world has (chooseLanding), made level
  const landing = chooseLanding(ctx, K, W);
  // THE RAISED LAND (the kinds that have it: mesas, spires), stamped round the landing place, never on it or on the
  // ground the wreck, the pods and the walk to them use (src/planet/shapes.js raise)
  ctx.raised = new Float32Array(N * N); ctx.lava = new Float32Array(N * N); ctx.hardRock = K.id === 'canyon';
  if (K.raised) { const list = raisedList(ctx, landing, K.raised); raise(ctx, list); (ctx.counts || (ctx.counts = {})).mesas = list.filter((f) => f.type === 'mesa').length; ctx.counts.spires = list.filter((f) => f.type === 'spire').length; ctx.raisedList = list; }
  // THE SHORT ROCK SPIRES (PLANETS 3, a world with stacks): after the mesas and spires, from their own random numbers
  if (K.raised && ctx.feature && ctx.feature.id === 'stacks') {
    ctx.stack = new Float32Array(N * N);
    const stacks = stackList(ctx, landing, { ...K.raised, keep: Math.max(K.raised.keep, KEEP_NEW) }, ctx.feature, ctx.raisedList); raise(ctx, stacks);
    ctx.counts.stacks = stacks.length; ctx.raisedList = ctx.raisedList.concat(stacks);
  }
  // THE BEDS AND THE WATER (PLANETS 3, a dry-bed world; a pond, lake or oasis world: the same stamp, a lake's with a
  // shallow bowl under its level and the water drawn over it, src/planet/water.js): after all the raised land, from
  // their own random numbers, clear of it and of the landing place (src/planet/features.js)
  if (K.raised && ctx.feature && ctx.feature.basin) {
    const F = ctx.feature;
    // (THE BED UNDER THE LANDING PLACE, on a dry-bed world: src/planet/features.js landingBed; only where the landing place
    // is low ground, the land rising round it on all sides (the game's maker, 2026-12-01: "it only makes sense to have a
    // "dry lake bed" in the low areas where water would have accumulated"; inLowGround); on high ground the ship sets down
    // on the plain level ground, the land as it was. The other beds keep clear of it and of the land round it)
    let under = BED_UNDER_LANDING && F.basin === 'bed' && mayBeLow(ctx, landing, K.id) ? landingBed(ctx, landing, K.id) : null;
    if (under && !inLowGround(ctx, under)) under = null;
    const low = basinLow(ctx), list = basinList(ctx, landing, F, Math.max(K.raised.keep, KEEP_NEW), ctx.raisedList, K.id, 'basins', under ? [under] : [], low);
    if (under) { raiseHills(ctx, under); list.unshift(under); ctx.counts.landingBed = under.shrunk ? 'smaller' : 'full'; }
    if (F.ponds) list.push(...basinList(ctx, landing, { ...F, count: F.ponds, r: F.pondR }, Math.max(K.raised.keep, KEEP_NEW), ctx.raisedList, K.id, 'ponds', list, low));
    stampBasins(ctx, list); ctx.basins = list;
    ctx.counts[F.basin === 'bed' ? 'beds' : 'lakes'] = list.length;
  }

  // what the ground is: steepness, its hollows (the land's height smoothed over 30 m), then the kind's own paint
  ctx.slope = steepness(ctx);
  ctx.low = blur(H, N, Math.round(15 / T));
  ctx.rock = new Float32Array(N * N); ctx.tone = new Float32Array(N * N); ctx.growth = new Float32Array(N * N); ctx.woods = new Float32Array(N * N);
  K.paint(ctx);
  // THE SHORT ROCK SPIRES' ROCK: their columns bare rock (the world's own and its bands, not the lava's dark), their flat
  // cap stones a shade lighter (weathered, catching the sky)
  if (ctx.stack) for (let k = 0; k < N * N; k++) { const s = ctx.stack[k]; if (s > 0) { const c = smoothT(0.12, 0.45, s); ctx.rock[k] = Math.max(ctx.rock[k], c); ctx.growth[k] *= 1 - c; ctx.woods[k] *= 1 - c; ctx.tone[k] += 0.12 * smoothT(0.92, 1.0, s); } }
  // ON THE BEDS nothing grows or stands, nor on their first metres; bare of rock; on a meadow a ring of taller plants
  // round each, on its bank
  // (IN THE WATER the same, its bed bare under it; the OASIS POOLS ringed thick with plants out to `oasis.grow` metres
  // and with pines from `oasis.woods[0]` to `[1]` metres out: PLANETS 3 ruling 8)
  const wet = ctx.feature && ctx.feature.basin === 'lake', oasis = ctx.feature && ctx.feature.id === 'oasis' ? WATER.oasis : null;
  if (ctx.bedE) for (let k = 0; k < N * N; k++) {
    const e = ctx.bedE[k]; if (e > (oasis ? oasis.woods[1] + 4 : 20)) continue;
    // (by the water the grass grows down to its edge)
    const bare = wet ? 1 - smoothT(-1.0, 0.3, e) : 1 - smoothT(0.5, 1.5, e);
    ctx.growth[k] *= 1 - bare; ctx.woods[k] *= smoothT(4, 8, e);    // (no tree's crown over a bed) ctx.rock[k] *= 1 - bare;
    if (K.id === 'meadow') ctx.growth[k] = Math.max(ctx.growth[k], smoothT(1.5, 3, e) * (1 - smoothT(10, 14, e)) * (1 - ctx.rock[k]));
    if (oasis) {
      const steep = 1 - smoothT(0.36, 0.58, ctx.slope[k]);   // (off ground steeper than 20 to 30 degrees)
      ctx.growth[k] = Math.max(ctx.growth[k], smoothT(1.0, 2.5, e) * (1 - smoothT(oasis.grow - 6, oasis.grow, e)) * steep);
      ctx.woods[k] = Math.max(ctx.woods[k], oasis.thick * smoothT(oasis.woods[0], oasis.woods[0] + 4, e) * (1 - smoothT(oasis.woods[1] - 8, oasis.woods[1], e)) * steep);
      ctx.rock[k] *= smoothT(2, 10, e) * 0.6 + 0.4;
    }
  }
  // THE BOULDER FIELDS' ROCKY GROUND (PLANETS 3, src/planet/features.js): painted after the woods are, so every tree
  // stands where it did; the boulders themselves are the cover's (src/planet/cover.js)
  if (ctx.feature && ctx.feature.id === 'boulders') {
    const bf = boulderField(seed), F = field(ctx, (u, v) => bf(-P / 2 + u * P, -P / 2 + v * P), 4);
    for (let k = 0; k < N * N; k++) ctx.rock[k] = Math.max(ctx.rock[k], BOULDERS.paint * F[k]);
  }
  // (its own plants and trees: PLANETS 3, src/planet/kinds.js coverOf; the trees stand where they did, only their kind and size its own)
  const cover = coverOf(seed, K), crown = cover.trees ? cover.trees.crown : 0;

  // the two pictures of it: NM (which way it faces, x and z, and how rocky and bright), EX (what grows, and where
  // the landing place is, so nothing stands on it)
  const NM = new Uint8Array(N * N * 4), EX = new Uint8Array(N * N * 4), m = N - 1, b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  // (the beds' mark, one byte a sample: src/planet/features.js basinMark; only on a world with beds or lakes)
  const MK = ctx.bedE ? new Uint8Array(N * N) : null;
  if (MK) for (let k = 0; k < N * N; k++) MK[k] = b(basinMark(ctx.bedE[k]));
  let minH = Infinity, maxH = -Infinity;
  // (HARD ROCK: on the mesas and spires, and on a canyon's rock, which way the ground faces is read keeping its creases: of
  // the slope to each side the gentler, so a cliff's top edge is flat right to its lip and the cliff steep from the next
  // sample, not rounded over the two (the game's maker, 2026-12-01: "more hard edges on the mesas and volcano cores";
  // src/planet/shapes.js RAISED.cap); elsewhere, the rolling land, as it was)
  const hardR = K.raised ? ctx.raised : null, hardC = K.id === 'canyon' ? ctx.rock : null;
  const crease = (a, c, w) => { const g = Math.abs(a) < Math.abs(c) ? a : c; return (a + c) / 2 + (g - (a + c) / 2) * w; };
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    let dx = (H[j * N + ((i + 1) & m)] - H[j * N + ((i - 1) & m)]) / (2 * T), dz = (H[((j + 1) & m) * N + i] - H[((j - 1) & m) * N + i]) / (2 * T);
    const hk = hardR ? (hardC && hardC[k] > hardR[k] ? hardC[k] : hardR[k]) : 0;
    if (hk > 0) { dx = crease((H[j * N + ((i + 1) & m)] - H[k]) / T, (H[k] - H[j * N + ((i - 1) & m)]) / T, hk); dz = crease((H[((j + 1) & m) * N + i] - H[k]) / T, (H[k] - H[((j - 1) & m) * N + i]) / T, hk); }
    const l = Math.sqrt(dx * dx + 1 + dz * dz);
    const x = wrapD(-P / 2 + i * T - landing.x, P), z = wrapD(-P / 2 + j * T - landing.z, P), d = Math.sqrt(x * x + z * z);
    const near = 1 - Math.min(1, Math.max(0, (d - landing.flat) / landing.edge));   // (1 on the landing place, easing out)
    // (on the landing place the ground keeps its own colours, a little quieter; nothing stands on it: src/planet/cover.js)
    NM[k * 4] = b(-dx / l * 0.5 + 0.5); NM[k * 4 + 1] = b(-dz / l * 0.5 + 0.5); NM[k * 4 + 2] = b(ctx.rock[k] * (1 - near)); NM[k * 4 + 3] = b(ctx.tone[k] * (1 - 0.6 * near) * 0.5 + 0.5);
    // (the landing place's mark tops out a step short of full: full is kept for what is cleared under the wreck, the pods
    // and the way to them, src/planet/wreck.js clearUnder, where nothing at all stands)
    EX[k * 4] = b(ctx.growth[k]); EX[k * 4 + 1] = Math.min(254, b(near)); EX[k * 4 + 2] = b(Math.min(1, ctx.woods[k] * crown)); EX[k * 4 + 3] = b(ctx.raised[k]);
    if (H[k] < minH) minH = H[k]; if (H[k] > maxH) maxH = H[k];
  }
  const trees = layTrees(ctx, cover, landing);
  if (trees.length) (ctx.counts || (ctx.counts = {})).trees = trees.length / TREE_STRIDE;

  const ms = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
  return finishLand({ seed, kindId: K.id, N, H, NM, EX, MK, basins: (ctx.basins || []).map(({ type, x, z, r, edge, reach, level, depth, turn, warp = 1, landing: under = false, view = false, seen = false }) => ({ type, x, z, r, edge, reach, level, depth, turn, warp, landing: under, view, seen })), trees, landing, minH, maxH, craters: ctx.craters || [], raised: (ctx.raisedList || []).map(({ type, x, z, r, h, reach }) => ({ type, x, z, r, h, reach })), counts: ctx.counts || {}, ms });
}
// the land from its numbers alone (as a worker hands them back: src/planet/worker.js), with its ways of reading itself
export function finishLand({ seed, kindId, N, H, NM, EX, MK = null, basins = [], trees = new Float32Array(0), landing, minH, maxH, craters = [], raised = [], counts = {}, ms = 0 }) {
  const K = kindById(kindId), P = WIDTH, T = P / N, R = rng(subSeed(seed, 'palette')), familiar = familiarOf(seed, K), W = worldOf(seed, K);
  const land = {
    seed, kind: K, kindId: K.id, N, width: P, gap: T, H, NM, EX, trees, landing, minH, maxH, ms, familiar, raised,
    world: W.world, feature: W.feature, look: W.look, cover: coverOf(seed, K), MK, basins,
    // how much of a dry bed (or the second builder's lake) a point is: 0 none, 1 well inside it (src/planet/features.js
    // basinMark: the flat begins at 0.75 of the mark)
    basinAt: (x, z) => (MK ? Math.min(1, MK[sampleK(N, P, x, z)] / 191) : 0),
    // how far outside the nearest bed's or lake's outline a point is (metres, under 0 inside; BASIN.mark (3) or more away
    // from any, -BASIN.rim (-8) or less well inside one), read smoothly between the mark's samples
    edgeAt: (x, z) => (MK ? markEdge(sampleM(MK, N, P, x, z)) : BASIN.mark),
    // THE WATER (PLANETS 3: the pond, lake and oasis worlds): its lakes and ponds, and the level of the water standing at
    // a point (-Infinity where there is none; a lake's bowl is at most 0.8 m under it: src/planet/features.js LAKE);
    // surfaceAt the ground or the water over it, whichever is higher: what the ship, the autopilot and the camera treat
    // as the ground (she wades: her feet walk on the bed, heightAt)
    lakes: basins.filter((b) => b.type === 'lake'), view: basins.find((b) => b.view) || null,
    waterAt: (x, z) => waterAt(land, x, z),
    surfaceAt: (x, z) => Math.max(sampleH(H, N, P, x, z), waterAt(land, x, z)),
    palette: K.palette(R, { familiar }), craters, counts,
    heightAt: (x, z) => sampleH(H, N, P, x, z),
    normalAt: (x, z) => { const e = T, dx = (sampleH(H, N, P, x + e, z) - sampleH(H, N, P, x - e, z)) / (2 * e), dz = (sampleH(H, N, P, x, z + e) - sampleH(H, N, P, x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); return [-dx / l, 1 / l, -dz / l]; },
    slopeAt: (x, z) => Math.acos(Math.min(1, land.normalAt(x, z)[1])) * 180 / Math.PI,
    // what grows at a point (0..1), and how rocky it is (0..1): the cover's own reading of the ground
    growthAt: (x, z) => sampleB(EX, N, P, x, z, 0), rockAt: (x, z) => sampleB(NM, N, P, x, z, 2), landingAt: (x, z) => sampleB(EX, N, P, x, z, 1),
    // (how much of the ground the trees' crowns cover there: PLANETS 3, nothing stands in a wood)
    crownAt: (x, z) => sampleB(EX, N, P, x, z, 2),
    toneAt: (x, z) => sampleB(NM, N, P, x, z, 3) * 2 - 1,
    // WHERE THE WORLD'S OWN THING IS (PLANETS 3: the Planet Lab's views and the checks): [{ x, z, r, h }] within 700 m of
    // the landing place, nearest first
    featureSpots: () => featureSpots(land),
    // the numbers alone, to hand from a worker (their buffers can be moved, not copied)
    data: () => ({ seed, kindId: K.id, N, H, NM, EX, MK, basins, trees, landing, minH, maxH, craters, raised, counts, ms: land.ms }),
  };
  return land;
}

function waterAt(land, x, z) {
  const W = land.lakes; if (!W.length) return -Infinity;
  const P = land.width;
  for (const b of W) {
    const dx = wrapD(x - b.x, P), dz = wrapD(z - b.z, P);
    if (dx * dx + dz * dz > b.reach * b.reach) continue;
    // (in its outline, or within its mark's few metres of it, where the bank is never under the level: never the land
    // beyond, which may be lower)
    if (land.MK[sampleK(land.N, P, x, z)] === 0 || sampleH(land.H, land.N, P, x, z) >= b.level) return -Infinity;
    return b.level;
  }
  return -Infinity;
}
function featureSpots(land) {
  const F = land.feature, L = land.landing, P = WIDTH, out = [];
  if (!F) return out;
  if (F.id === 'boulders') {
    const bf = boulderField(land.seed);
    for (let z = -700; z <= 700; z += 24) for (let x = -700; x <= 700; x += 24) { const d = Math.hypot(x, z); if (d > 80 && d < 700 && bf(L.x + x, L.z + z) > 0.8) out.push({ x: L.x + x, z: L.z + z, r: 8, h: 3, d }); }
  }
  if (F.id === 'domes' || F.id === 'mounds') {
    const M = land.mounds || (land.mounds = moundList(land));
    for (let i = 0; i < M.length; i += MOUND_STRIDE) { const d = Math.hypot(wrapD(M[i] - L.x, P), wrapD(M[i + 2] - L.z, P)); if (d < 700) out.push({ x: M[i], z: M[i + 2], r: M[i + 3] * 0.5, h: M[i + 3], d }); }
  }
  for (const f of land.raised) if (f.type === 'stack') out.push({ x: f.x, z: f.z, r: f.r, h: f.h, d: Math.hypot(wrapD(f.x - L.x, P), wrapD(f.z - L.z, P)) });
  for (const b of land.basins || []) if (!b.landing) out.push({ x: b.x, z: b.z, r: b.r, h: 0, d: Math.hypot(wrapD(b.x - L.x, P), wrapD(b.z - L.z, P)) });
  return out.sort((a, b) => a.d - b.d);
}

// THE TREES, laid over the whole ground once: it is cut into squares of the kind's `cell` metres (a whole number of
// them across, so they repeat with the ground), and in each a tree stands, or not, by the chance the kind's paint gave
// there (ctx.woods), somewhere inside it; none on steep ground, nor on the landing place or within TREE_CLEAR metres
// of its level ground. Which of the kind's trees each is goes by the shares the seed picked for this world (from..to),
// its size a little different each (three quarters to one and a quarter of its kind's), turned any way. It stands on
// the lowest ground round its trunk, so on a slope it doesn't float. The same seed, the same trees.
function layTrees(ctx, cover, landing) {
  const T0 = cover.trees; if (!T0 || !T0.kinds.length) return new Float32Array(0);
  const { N, P, H, woods, seed } = ctx, n = Math.round(P / T0.cell), C = P / n, R = rng(subSeed(seed, 'trees')), sd = subSeed(seed, 'tree') | 0;
  const shares = T0.kinds.map((t) => t.share[0] + (t.share[1] - t.share[0]) * R()), total = shares.reduce((s, v) => s + v, 0);
  const hAt = (x, z) => sampleH(H, N, P, x, z), clear = landing.flat + TREE_CLEAR, out = [];
  const steep = Math.tan(TREE_STEEP * Math.PI / 180), e = 1.5;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -P / 2 + (i + hash2(i, j, sd)) * C, z = -P / 2 + (j + hash2(i, j, sd + 1)) * C;
    const si = Math.round((x + P / 2) / (P / N)) & (N - 1), sj = Math.round((z + P / 2) / (P / N)) & (N - 1);
    if (hash2(i, j, sd + 2) >= woods[sj * N + si]) continue;
    if (Math.hypot(wrapD(x - landing.x, P), wrapD(z - landing.z, P)) < clear) continue;
    if (Math.hypot(hAt(x + e, z) - hAt(x - e, z), hAt(x, z + e) - hAt(x, z - e)) / (2 * e) > steep) continue;
    let t = hash2(i, j, sd + 3) * total, k = 0; for (; k < shares.length - 1; k++) { if ((t -= shares[k]) < 0) break; }
    const kind = T0.kinds[k], height = TREES[kind.tree].height * kind.size * (0.75 + 0.5 * hash2(i, j, sd + 4));
    // (the trunk's foot reaches out about a thirtieth of the tree's height)
    const r = height / 30; let y = hAt(x, z); for (let a = 0; a < 6; a++) y = Math.min(y, hAt(x + Math.cos(a * 1.047) * r, z + Math.sin(a * 1.047) * r));
    out.push(x, y, z, height, hash2(i, j, sd + 5) * Math.PI * 2, k);
  }
  return Float32Array.from(out);
}
export { KINDS };

const smoothT = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
// the shortest way round from one point to another across the repeating ground (metres)
export const wrapD = (d, P = WIDTH) => d - P * Math.round(d / P);
// the height at any point, between the four samples round it (the ground's picture reads them the same way)
export function sampleH(H, N, P, x, z) {
  const T = P / N, fx = (x + P / 2) / T, fz = (z + P / 2) / T, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, m = N - 1;
  const i0 = ix & m, i1 = (ix + 1) & m, j0 = (iz & m) * N, j1 = ((iz + 1) & m) * N;
  const a = H[j0 + i0], c = H[j0 + i1], d = H[j1 + i0], e = H[j1 + i1];
  return (a + (c - a) * tx) * (1 - tz) + (d + (e - d) * tx) * tz;
}
function sampleM(M, N, P, x, z) {
  const T = P / N, fx = (x + P / 2) / T, fz = (z + P / 2) / T, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, m = N - 1;
  const a = M[(iz & m) * N + (ix & m)], c = M[(iz & m) * N + ((ix + 1) & m)], d = M[((iz + 1) & m) * N + (ix & m)], e = M[((iz + 1) & m) * N + ((ix + 1) & m)];
  return ((a + (c - a) * tx) * (1 - tz) + (d + (e - d) * tx) * tz) / 255;
}
function sampleK(N, P, x, z) { const T = P / N; return (Math.round((z + P / 2) / T) & (N - 1)) * N + (Math.round((x + P / 2) / T) & (N - 1)); }
function sampleB(A, N, P, x, z, ch) {
  const T = P / N, i = Math.round((x + P / 2) / T) & (N - 1), j = Math.round((z + P / 2) / T) & (N - 1);
  return A[(j * N + i) * 4 + ch] / 255;
}

// the spot near the middle where the land is most nearly level already (so making it level changes it least)
// THE SUN ON AN AIRLESS WORLD (the game's own sky: world/sky.js DIR.sun, at(-145, 12), its turn 112 added), toward it
const MOON_SUN = (() => { const a = (-145 + 112) * Math.PI / 180, e = 12 * Math.PI / 180; return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; })();
// SET DOWN IN THE SUN, on a world with no air (the game's maker: "so you walk in sunlight and see the long black shadows
// round you"): how much of the landing place and the ground round it the sun reaches, as the light picture works it out
// (src/planet/ground.js LIGHT_FRAG: the steepest rise of the land toward the sun against the sun's own height), at its
// middle and three rings out to `SUNNY.reach` metres; a spot is sunny when at least `SUNNY.least` of them are lit
export const SUNNY = { reach: 48, least: 0.9 };
export function sunLit(H, N, P, x, z, y, sun) {
  const T = P / N, l = Math.hypot(sun[0], sun[2]) || 1e-4, dx = sun[0] / l, dz = sun[2] / l, tanSun = sun[1] / l;
  let steepest = -1e9;
  for (let d = T * 0.75; d <= 2200; d *= 1.13) steepest = Math.max(steepest, (sampleH(H, N, P, x + dx * d, z + dz * d) - y) / d);
  return tanSun - steepest > 0.06;
}
function sunnyAt(ctx, x, z, y) {
  const { N, P, H, sun } = ctx; let lit = 0, n = 0;
  const pts = [[0, 0]]; for (const r of [SUNNY.reach / 3, (2 * SUNNY.reach) / 3, SUNNY.reach]) for (let a = 0; a < 12; a++) pts.push([Math.cos(a * Math.PI / 6) * r, Math.sin(a * Math.PI / 6) * r]);
  for (const [ox, oz] of pts) { const inside = Math.hypot(ox, oz) <= LANDING.flat, h = inside ? y : sampleH(H, N, P, x + ox, z + oz); if (sunLit(H, N, P, x + ox, z + oz, h + 0.25, sun)) lit++; n++; }
  return lit / n;
}
function findLanding(ctx) {
  const { N, P, T, H } = ctx, { flat, within } = LANDING, step = 20, r = flat + 12;
  let best = null;
  const all = [];
  for (let z = -within; z <= within; z += step) for (let x = -within; x <= within; x += step) {
    if (Math.hypot(x, z) > within) continue;
    let s = 0, s2 = 0, n = 0;
    for (let dz = -r; dz <= r; dz += 6) for (let dx = -r; dx <= r; dx += 6) { if (dx * dx + dz * dz > r * r) continue; const h = sampleH(H, N, P, x + dx, z + dz); s += h; s2 += h * h; n++; }
    const mean = s / n, spread = Math.sqrt(Math.max(0, s2 / n - mean * mean)) + Math.hypot(x, z) * 0.004;   // (nearer the middle wins a tie)
    all.push({ x, z, mean, spread });
    if (!best || spread < best.spread) best = { x, z, mean, spread };
  }
  if (!ctx.sun) return best;
  // (with no air: the most nearly level of the sunny ones; if none is, the sunniest)
  all.sort((a, b) => a.spread - b.spread);
  let sunniest = null;
  for (const c of all) { c.lit = sunnyAt(ctx, c.x, c.z, c.mean); if (c.lit >= SUNNY.least) return c; if (!sunniest || c.lit > sunniest.lit) sunniest = c; }
  return sunniest;
}
// the landing place of the kind asked, made level; its `how` the kind it came out (plain where none of the kind was found)
function chooseLanding(ctx, K, W) {
  const want = landingKind(ctx.seed, K, W);
  // (the moon's high ground, where it has none in the sun, is another of its level places)
  for (const how of want === 'high' && !K.air ? ['high', 'level'] : want === 'plain' ? [] : [want]) {
    const cands = flatPlaces(ctx, how);
    if (how === 'bed') {
      // (the best hollows tried in turn: made level, the bed under it sized, and kept only if that bed is in low ground;
      // each try put back as it was: the land within the flattening's reach saved first)
      const { N, P, T, H } = ctx, m = N - 1, n = Math.ceil((LANDING.flat + LANDING.edge) / T) + 1;
      for (const c of cands.slice(0, LANDING_FIND.tries)) {
        const ci = Math.round((c.x + P / 2) / T), cj = Math.round((c.z + P / 2) / T), keep = new Float32Array((2 * n + 1) ** 2);
        for (let dj = -n, q = 0; dj <= n; dj++) for (let di = -n; di <= n; di++, q++) keep[q] = H[((cj + dj) & m) * N + ((ci + di) & m)];
        const L = flatten(ctx, c);
        const ok = mayBeLow(ctx, L, K.id) && inLowGround(ctx, landingBed(ctx, L, K.id));
        if (ok) { L.how = 'bed'; return L; }
        for (let dj = -n, q = 0; dj <= n; dj++) for (let di = -n; di <= n; di++, q++) H[((cj + dj) & m) * N + ((ci + di) & m)] = keep[q];
      }
      continue;
    }
    // (on the moon a sunny one, as plain ground must be; a level place: one of the sunniest of its level places, at least
    // LANDING_FIND.lit of it in the sun (the moon's sun is low: on some moons none is in the sun all round), picked by the seed)
    let ok = ctx.sun ? [] : cands;
    if (ctx.sun && how === 'level') ok = cands.slice(0, LANDING_FIND.sunny).map((c) => ({ ...c, lit: sunnyAt(ctx, c.x, c.z, c.mean) })).filter((c) => c.lit >= LANDING_FIND.lit).sort((a, b) => b.lit - a.lit || a.spread - b.spread);
    else if (ctx.sun) for (const c of cands.slice(0, LANDING_FIND.sunny)) if (sunnyAt(ctx, c.x, c.z, c.mean) >= SUNNY.least) { ok.push(c); break; }
    const spot = how === 'level' ? ok[Math.floor(rng(subSeed(ctx.seed, 'landing level'))() * Math.min(ok.length, LANDING_FIND.pickOf))] : ok[0];
    if (spot) { const L = flatten(ctx, spot); L.how = how; return L; }
  }
  const L = flatten(ctx, findLanding(ctx)); L.how = 'plain';
  return L;
}
// the flat places of a kind ('high', 'low', 'bed' or 'level'), best first: { x, z, mean, spread, score }
function flatPlaces(ctx, kind) {
  const { N, P, H } = ctx, F = LANDING_FIND, r = LANDING.flat + 12, at = (x, z) => sampleH(H, N, P, x, z), out = [];
  const wide = kind === 'bed' ? F.bedWide : F.wide, step = kind === 'bed' ? F.bedStep : F.step;
  const ways = Array.from({ length: 16 }, (_, a) => [Math.cos(a * Math.PI / 8), Math.sin(a * Math.PI / 8)]);
  for (let z = -wide; z <= wide; z += step) for (let x = -wide; x <= wide; x += step) {
    if (Math.hypot(x, z) > wide) continue;
    // (a first look, nine samples: the middle and eight round it at the edge of the flat; where they differ by more than
    // `quick` times the spread allowed, no closer look)
    const lim = kind === 'level' ? F.levelFlat : F.level, c0 = at(x, z); let lo = c0, hi = c0;
    for (let a = 0; a < 16; a += 2) { const g = at(x + ways[a][0] * r, z + ways[a][1] * r); if (g < lo) lo = g; if (g > hi) hi = g; }
    if (hi - lo > lim * F.quick) continue;
    let s = 0, s2 = 0, n = 0;
    for (let dz = -r; dz <= r; dz += 11) for (let dx = -r; dx <= r; dx += 11) { if (dx * dx + dz * dz > r * r) continue; const h = at(x + dx, z + dz); s += h; s2 += h * h; n++; }
    const mean = s / n, spread = Math.sqrt(Math.max(0, s2 / n - mean * mean)); if (spread > lim) continue;   // (the moon's land is rougher: its level places looser)
    let q = 0, q2 = 0, k = 0;
    for (const [c, sn] of ways) for (const d of [48, 60, 72]) { const h = at(x + c * d, z + sn * d); q += h; q2 += h * h; k++; }
    if (Math.sqrt(Math.max(0, q2 / k - (q / k) ** 2)) > (kind === 'level' ? F.levelRoom : F.room)) continue;
    let score;
    if (kind === 'level') score = 0;
    else if (kind === 'high') { let ring = 0; for (const [c, sn] of ways) ring += at(x + c * 110, z + sn * 110) + at(x + c * 160, z + sn * 160); score = mean - ring / 32; if (score < F.high) continue; }
    else {
      // (how much the land rises on each way out before it falls a metre under; a hollow for a bed on its lowest way, a
      // valley's floor on all but `open` of them)
      const tops = ways.map(([c, sn]) => { let top = -Infinity; for (let d = 60; d <= 180; d += 20) { const h = at(x + c * d, z + sn * d) - mean; if (h < -1) break; if (h > top) top = h; } return top; }).sort((p, q) => p - q);
      // (a bed's hollow rising a metre on its lowest way already, as its bed must: src/planet/features.js CUP)
      score = kind === 'bed' ? tops[0] : tops[F.open]; if (score < (kind === 'bed' ? CUP.rise : F.low)) continue;
    }
    out.push({ x, z, mean, spread, score: score - spread });
  }
  return out.sort((a, b) => b.score - a.score || a.spread - b.spread);
}
// make it level: the land round the spot eased to its mean height, all the way within `flat` metres (a trace of the
// old shape left, a few centimetres, so it is not a polished floor), back to the land as it was by `flat + edge`
function flatten(ctx, spot) {
  const { N, P, T, H } = ctx, { flat, edge } = LANDING, n = Math.ceil((flat + edge) / T), ci = Math.round((spot.x + P / 2) / T), cj = Math.round((spot.z + P / 2) / T), m = N - 1;
  // the level: the mean height within the flat part
  let s = 0, c = 0;
  for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) { const d = Math.hypot(di, dj) * T; if (d <= flat) { s += H[((cj + dj) & m) * N + ((ci + di) & m)]; c++; } }
  const y = s / c, keep = 0.025;
  for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
    const d = Math.hypot(di, dj) * T; if (d > flat + edge) continue;
    const t = Math.min(1, Math.max(0, (d - flat) / edge)), w = 1 - t * t * (3 - 2 * t), k = ((cj + dj) & m) * N + ((ci + di) & m);
    H[k] = y + (H[k] - y) * (1 - w * (1 - keep));
  }
  return { x: -P / 2 + (ci & m) * T, z: -P / 2 + (cj & m) * T, y, flat, edge };
}
