// THE LAND OF THE ECOSYSTEM LAB: a flat map cut in two by a river, with lakes and ponds to drink from, and plants as
// a grid of amounts in three layers (low plants, shrubs, high leaves) that regrow, faster near water and in the wet
// season. Insects (on land) and fish (in water) are counted the same way: amounts in a grid, never drawn as animals.
// Time: a day is TPD steps, a year DPY days (short years, so generations pass while you watch); the first half of the
// year is the wet season, the second the dry one; each day has a night.
// Nothing here knows about animals: they read and eat the amounts.
import { hash2 } from './rng.js?v=12';

export const TPD = 40, DPY = 20, TPY = TPD * DPY;   // steps a day, days a year, steps a year
export const CELL = 20;                             // one grid cell is this many map units across
export const LOW = 0, SHRUB = 1, HIGH = 2, INSECTS = 3, FISH = 4;
export const FOODS = ['low', 'shrub', 'high', 'insects', 'fish', 'carrion', 'meat', 'eggs'];
export const LAND = 0, DEEP = 1, FORD = 2, POND = 3;
// (the most a rich cell can hold of each layer, and how fast each regrows a day; the Plants slider scales the first)
export const LAYER_CAP = [130, 700, 800, 12, 60], LAYER_GROW = [0.14, 0.2, 0.08, 0.3, 0.2];

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function noise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, seed) {
  let s = 0, amp = 0.5, f = 1, tot = 0;
  for (let o = 0; o < 4; o++) { s += amp * noise(x * f, y * f, seed + o * 101); tot += amp; amp *= 0.5; f *= 2; }
  return s / tot;
}

// ---- the calendar and the sky ----
export const yearOf = (tick) => tick / TPY;
export const dayOfYear = (tick) => (tick / TPD) % DPY;
export const timeOfDay = (tick) => (tick % TPD) / TPD;          // 0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight
export const lightAt = (tick) => smooth(-0.18, 0.22, Math.sin(2 * Math.PI * timeOfDay(tick)));   // 0 night .. 1 day
// (how wet the season is, 1 the height of the wet season, 0 the depth of the dry one; `seasons` 0 turns them off)
export const wetAt = (tick, seasons = 1, shift = 0) => 1 - seasons * (0.5 - 0.5 * Math.cos(2 * Math.PI * dayOfYear(tick) / DPY - shift));
// (how hot it is: -1 a cold night, +1 a hot noon; the dry season has hotter days and colder nights)
export function heatAt(tick, seasons = 1) {
  const dry = 1 - wetAt(tick, seasons);
  return Math.sin(2 * Math.PI * (timeOfDay(tick) - 0.06)) * (0.6 + 0.3 * dry) + 0.1 * dry;
}

export function makeWorld(seed, S) {
  const W = S.w, H = S.h, N = W * H;
  // (THE SCALE, round six: the same land feeds this share of the animals. Its plants hold less and grow back slower, each by
  // the square root of the scale (at a quarter: half as much in a grown patch, regrowing at half the speed), and a run
  // starts with this share of each kind's usual numbers. Measured against the other two ways (scaleBy 'growth': only the
  // regrowth, all of it; 'plants': only how much a patch holds): at a twelfth, regrowth alone left plant eaters starving
  // by patches too slow to come back, and thin patches alone starved the big ones, whose mouthfuls emptied them)
  const SC = S.scale > 0 ? S.scale : 1, HOW = S.scaleBy || 'both', SG = HOW === 'plants' ? 1 : HOW === 'both' ? Math.sqrt(SC) : SC, SP = HOW === 'plants' ? SC : HOW === 'both' ? Math.sqrt(SC) : 1;
  const type = new Uint8Array(N), bank = new Uint8Array(N), fert = new Float32Array(N), forest = new Float32Array(N);
  const rs = seed * 7 + 3, p1 = hash2(1, 1, rs) * 6.283, p2 = hash2(2, 1, rs) * 6.283;
  const riverX = (y) => W * 0.5 + W * 0.10 * Math.sin(y / H * 5.2 + p1) + W * 0.04 * Math.sin(y / H * 13 + p2);
  // the river, top to bottom
  if (S.river) for (let y = 0; y < H; y++) {
    const xc = riverX(y), hw = 1.5 + 1.0 * noise(y * 0.15, 0.5, rs);
    for (let x = Math.max(0, Math.floor(xc - hw)); x <= Math.min(W - 1, Math.ceil(xc + hw)); x++) type[y * W + x] = DEEP;
  }
  // its fords: shallow places an animal can wade across
  const fordRows = [];
  for (let k = 0; k < S.fords; k++) {
    const fy = Math.max(2, Math.min(H - 3, Math.floor(H * ((k + 0.5) / S.fords) + (hash2(k, 7, rs) - 0.5) * H * 0.12)));
    fordRows.push(fy);
    for (let dy = -1; dy <= 1; dy++) for (let x = 0; x < W; x++) { const c = (fy + dy) * W + x; if (type[c] === DEEP) type[c] = FORD; }
  }
  // a lake on each bank, and seasonal ponds that dry up in the dry season
  const blob = (cx, cy, r, t, k) => {
    for (let y = Math.max(0, Math.floor(cy - r - 2)); y <= Math.min(H - 1, Math.ceil(cy + r + 2)); y++)
      for (let x = Math.max(0, Math.floor(cx - r - 2)); x <= Math.min(W - 1, Math.ceil(cx + r + 2)); x++) {
        const d = Math.hypot(x - cx, (y - cy) * 1.15) / r, wob = 0.75 + 0.5 * noise(x * 0.35, y * 0.35, rs + k * 13);
        if (d < wob && type[y * W + x] === LAND) type[y * W + x] = t;
      }
  };
  for (let k = 0; k < S.lakes; k++) {
    const side = k % 2, per = Math.ceil(S.lakes / 2), slot = Math.floor(k / 2);
    const cx = W * (side ? 0.64 + 0.28 * hash2(k, 3, rs) : 0.08 + 0.28 * hash2(k, 3, rs)), cy = H * ((slot + 0.25 + 0.5 * hash2(k, 4, rs)) / per);
    blob(cx, cy, 2.2 + 2.3 * hash2(k, 5, rs), DEEP, k);
  }
  for (let k = 0; k < S.ponds; k++) {
    const cx = 4 + hash2(k, 11, rs) * (W - 8), cy = 4 + hash2(k, 12, rs) * (H - 8);
    if (S.river && Math.abs(cx - riverX(cy)) < 10) continue;
    blob(cx, cy, 1.2 + 1.0 * hash2(k, 13, rs), POND, 40 + k);
  }
  for (let y = 0; y < H; y++) { const xc = riverX(y); for (let x = 0; x < W; x++) { const c = y * W + x; bank[c] = type[c] === FORD ? 2 : (S.river && x > xc) ? 1 : 0; } }

  // how far each cell is from water, and which water cell is nearest: once for the year-round water, once with the ponds full
  function nearest(isSource) {
    const d = new Float32Array(N).fill(1e9), near = new Int32Array(N).fill(-1);
    for (let c = 0; c < N; c++) if (isSource(type[c])) { d[c] = 0; near[c] = c; }
    const relax = (c, o, w) => { if (d[o] + w < d[c]) { d[c] = d[o] + w; near[c] = near[o]; } };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = y * W + x;
      if (x > 0) relax(c, c - 1, 1); if (y > 0) relax(c, c - W, 1);
      if (x > 0 && y > 0) relax(c, c - W - 1, 1.414); if (x < W - 1 && y > 0) relax(c, c - W + 1, 1.414);
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const c = y * W + x;
      if (x < W - 1) relax(c, c + 1, 1); if (y < H - 1) relax(c, c + W, 1);
      if (x < W - 1 && y < H - 1) relax(c, c + W + 1, 1.414); if (x > 0 && y < H - 1) relax(c, c + W - 1, 1.414);
    }
    return { d, near };
  }
  const dry = nearest((t) => t === DEEP || t === FORD), wet = nearest((t) => t !== LAND);

  // what each cell can hold: open plains on the west bank, more forest on the east, richer near water
  const cap = [0, 1, 2, 3, 4].map(() => new Float32Array(N)), amt = [0, 1, 2, 3, 4].map(() => new Float32Array(N));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x, f = fbm(x * 0.06, y * 0.06, seed + 11);
    const fo = fbm(x * 0.045, y * 0.045, seed + 29) + (bank[c] === 1 ? 0.5 : bank[c] === 0 ? -0.5 : 0) * S.bankDiff * 0.3;
    fert[c] = f; forest[c] = type[c] === LAND || type[c] === POND ? smooth(0.42, 0.68, fo) * S.forest * 2 : 0;
    if (forest[c] > 1) forest[c] = 1;
    if (type[c] === DEEP || type[c] === FORD) { cap[FISH][c] = LAYER_CAP[FISH]; amt[FISH][c] = cap[FISH][c] * 0.7; continue; }
    const k = 1 + 0.5 * S.waterBoost * Math.exp(-dry.d[c] / 5), fr = forest[c];
    cap[LOW][c] = LAYER_CAP[LOW] * (0.45 + 0.9 * f) * (1 - 0.55 * fr) * k;
    cap[SHRUB][c] = LAYER_CAP[SHRUB] * (0.3 + 0.7 * f) * (0.4 + 0.6 * (1 - Math.abs(fr - 0.5) * 2)) * k;
    cap[HIGH][c] = LAYER_CAP[HIGH] * fr * (0.5 + 0.5 * f) * k;
    cap[INSECTS][c] = LAYER_CAP[INSECTS] * (0.3 + 0.7 * f) * k;
    for (let l = 0; l < 4; l++) amt[l][c] = cap[l][c] * 0.7 * S.plants * SP;
  }
  const capSum = cap.map((a) => a.reduce((s, v) => s + v, 0));

  const world = {
    W, H, N, scale: SC, plantScale: SP, width: W * CELL, height: H * CELL, type, bank, fert, forest, cap, amt, capSum, fordRows, riverX,
    dry, wet, pondsFull: true, share: [0.7, 0.7, 0.7, 0.7, 0.7], wetNow: 1,
    // (parasite eggs left on crowded ground, and sickness left in water: both filled in by health.js)
    dung: new Float32Array(N), germ: new Float32Array(N),
    // SCENT TRAILS: what every animal leaves on the ground as it goes, plant eaters and hunters apart (behaviour.js lays
    // it, fadeScent below thins it: gone in hours to a day, sooner when the rains wash it)
    scentPrey: new Float32Array(N), scentHunt: new Float32Array(N),
    fadeScent(keep) { const p = world.scentPrey, h = world.scentHunt; for (let c = 0; c < N; c++) { if (p[c] > 0) { p[c] *= keep; if (p[c] < 0.004) p[c] = 0; } if (h[c] > 0) { h[c] *= keep; if (h[c] < 0.004) h[c] = 0; } } },
    // (the scent as a picture laid over the land: plant eaters' trails pale yellow, hunters' trails red)
    paintScent(out) {
      world.paint(out);
      for (let c = 0; c < N; c++) {
        // (a single animal's trail is faint beside a herd's: shown on a curve so both can be seen)
        const o = c * 4, p = 1 - Math.exp(-world.scentPrey[c] * 4), h = 1 - Math.exp(-world.scentHunt[c] * 12);
        let r = out[o] * 0.45, g = out[o + 1] * 0.45, b = out[o + 2] * 0.5;
        r += (255 - r) * p * 0.9; g += (236 - g) * p * 0.9; b += (150 - b) * p * 0.9;
        r += (255 - r) * h; g += (60 - g) * h; b += (50 - b) * h;
        out[o] = r; out[o + 1] = g; out[o + 2] = b;
      }
      return out;
    },
    cellAt: (x, y) => Math.max(0, Math.min(H - 1, (y / CELL) | 0)) * W + Math.max(0, Math.min(W - 1, (x / CELL) | 0)),
    isWater: (c) => { const t = type[c]; return t === DEEP || t === FORD || (t === POND && world.pondsFull); },
    // (the nearest water as things stand this season: .d[cell] how far in cells, .near[cell] which water cell)
    water: () => world.pondsFull ? wet : dry,
    // ---- one step of growing: `dt` days of regrowth at this point of the year ----
    grow(tick, dt) {
      const seasons = S.seasons, growth = S.growth * SG, dryGrow = S.dryGrowth, move = S.rainMove, P = S.plants * SP;
      world.wetNow = wetAt(tick, seasons); world.pondsFull = world.wetNow > 0.35;
      const tot = [0, 0, 0, 0, 0], wd = (world.pondsFull ? wet : dry).d;
      for (let y = 0; y < H; y++) {
        // (the rains reach the north of the map first and leave it first, when "the rains move" is on)
        const w = wetAt(tick, seasons, move * Math.PI * (y / H - 0.5)), season = dryGrow + (1 - dryGrow) * w;
        for (let x = 0; x < W; x++) {
          const c = y * W + x, t = type[c];
          if (t === DEEP || t === FORD) {
            const K = cap[FISH][c], a = amt[FISH][c], g = LAYER_GROW[FISH] * growth * dt;
            const v = a + g * a * (1 - a / K) + 0.02 * K * dt; amt[FISH][c] = v > K ? K : v; tot[FISH] += amt[FISH][c];
            continue;
          }
          const boost = season * (1 + S.waterBoost * Math.exp(-wd[c] / 4)) * growth * dt;
          for (let l = 0; l < 4; l++) {
            const K = cap[l][c] * P; if (K <= 0) continue;
            const a = amt[l][c], g = LAYER_GROW[l] * boost;
            // (regrowth is fastest half grown and stops when full; a little always seeds in, so bare ground recovers)
            const v = a + g * a * (1 - a / K) + 0.012 * K * boost;
            amt[l][c] = v > K ? K : v; tot[l] += amt[l][c];
          }
        }
      }
      for (let l = 0; l < 5; l++) world.share[l] = capSum[l] > 0 ? tot[l] / (capSum[l] * (l < 4 ? P : 1)) : 0;
    },
    // ---- the map as a picture, one pixel a cell (the page stretches it) ----
    paint(out) {
      const dryish = 1 - world.wetNow;
      for (let c = 0; c < N; c++) {
        const t = type[c], o = c * 4;
        let r, g, b;
        if (t === DEEP) { r = 46; g = 92; b = 148; }
        else if (t === FORD) { r = 104; g = 156; b = 182; }
        else if (t === POND && world.pondsFull) { r = 70; g = 124; b = 168; }
        else {
          // bare ground (paler when dry), then each layer laid over it by how much is left
          r = 150 + 22 * dryish; g = 132 + 12 * dryish; b = 92 + 6 * dryish;
          if (t === POND) { r = 118; g = 100; b = 76; }
          const lo = Math.min(1, amt[LOW][c] / LAYER_CAP[LOW]), sh = Math.min(1, amt[SHRUB][c] / LAYER_CAP[SHRUB]) * 0.7, hi = Math.min(1, amt[HIGH][c] / LAYER_CAP[HIGH]) * 0.9;
          r += (128 - r) * lo; g += (164 - g) * lo; b += (72 - b) * lo;
          r += (84 - r) * sh; g += (126 - g) * sh; b += (58 - b) * sh;
          r += (38 - r) * hi; g += (82 - g) * hi; b += (46 - b) * hi;
        }
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
      }
      return out;
    },
  };
  world.grow(0, 0);
  return world;
}
