// THE LAND OF THE ECOSYSTEM LAB: a flat map cut in two by a river, with lakes and ponds to drink from, and plants as
// a grid of amounts in three layers (low plants, shrubs, high leaves) that regrow, faster near water and in the wet
// season. Insects (on land) and fish (in water) are counted the same way: amounts in a grid, never drawn as animals.
// THE THREE CLOCKS (the Real-time Ecosystem Lab). The game's maker: "events like attacking, walking, running and eating
// should happen at real time because that is what a player needs to see. But I think that the lifecycle should be in fast
// forward... Days cycles should be like 20-40 minutes, and years/seasons should be sped up."
//   SEEN: what a player watches runs at real speed. The clock counts ticks of half a second (TICK); walking, running, a
//   strike, a bite and a drink take their real seconds.
//   DAY: what a body or the land does within a day or two (hunger, thirst, tiredness, plants growing back, rot, scent)
//   runs on a day of DAY_SECS real seconds: at 30 minutes, 48 times faster than real (DAYX).
//   LIFE: growing up, ageing, breeding and the seasons run on a year of DPY days (his "4 days (2 hours)").
// The first half of the year is the wet season, the second the dry one; each day has a night. The day's length and the
// year's are settings of a run (setClock, from sim.js); every module reads them through these live bindings.
// Nothing here knows about animals: they read and eat the amounts.
import { hash2 } from './rng.js?v=34';
import { makeObstacles, CLEAR_WALK, blocks, findFine, waysOf, leastTo, nearestTo, octileOf, piecesOf, alongPieces } from './physics.js?v=36';
import { makeWade } from './wade.js?v=34';
import { makeFord } from './ford.js?v=1';
import { makeFence } from './fence.js?v=1';

export const TICK = 0.5;                            // seconds in a tick: the seen clock's smallest step
export let DAY_SECS = 1800, TPD = 3600, DPY = 4, TPY = 14400, DAYX = 48;   // a day in real seconds, ticks a day, days a year, ticks a year, the day clock's multiple
// (a run's clocks: a day of `dayMin` real minutes (20 to 40), a year of `dpy` days)
export function setClock(dayMin = 30, dpy = 4) {
  DAY_SECS = Math.round(dayMin * 60); TPD = Math.round(DAY_SECS / TICK); DPY = Math.max(1, Math.round(dpy)); TPY = TPD * DPY; DAYX = 86400 / DAY_SECS;
}
export const secs = (s) => Math.round(s / TICK);   // (seconds of the seen clock, as ticks)
const WHY_WADE = 95;   // (round thirteen: behaviour.js's line for a fisher wading into the sea)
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

// THE DINOSAUR ISLAND (the real-time lab, the game's maker: "The dinosaur island itself from the start"). The island helper's
// land file (island.js reads it: ~/pw/space-math/ISLAND_BAKE.md) has the island in cells of about 4 m: height, sea, sand, soil,
// rock, cliff, river, lake, slope, where a big body can walk, trees and boulders. The lab's plants, water and scent stay on
// its own 20 m cells, sampled from it: the sea and the cliffs are no land (and no drink), lakes are deep water to drink from,
// rivers shallow water to wade and drink, sand and rock grow little. Where a body can walk is read from the fine cells
// (canWalk): not the sea, not a lake, not ground too steep for its weight; slopes slow it and cost it (slopeAt).
export const SEA_BLUE = [34, 70, 112];
export function makeWorld(seed, S, land = null, T = null) {
  const isl = land ? sampleIsland(land, T, S.clearing || null, S.stones || null) : null;
  const W = isl ? isl.W : S.w, H = isl ? isl.H : S.h, N = W * H;
  // (THE SCALE, round six: the same land feeds this share of the animals. Its plants hold less and grow back slower, each by
  // the square root of the scale (at a quarter: half as much in a grown patch, regrowing at half the speed), and a run
  // starts with this share of each kind's usual numbers. Measured against the other two ways (scaleBy 'growth': only the
  // regrowth, all of it; 'plants': only how much a patch holds): at a twelfth, regrowth alone left plant eaters starving
  // by patches too slow to come back, and thin patches alone starved the big ones, whose mouthfuls emptied them)
  const SC = S.scale > 0 ? S.scale : 1, HOW = S.scaleBy || 'both', SG = HOW === 'plants' ? 1 : HOW === 'both' ? Math.sqrt(SC) : SC, SP = HOW === 'plants' ? SC : HOW === 'both' ? Math.sqrt(SC) : 1;
  const type = isl ? isl.type : new Uint8Array(N), bank = new Uint8Array(N), fert = new Float32Array(N), forest = new Float32Array(N);
  // (on the island: cells that are no drinking water and no land, the sea and the cliffs, and how good each cell's ground is)
  const nod = isl ? isl.nod : new Uint8Array(N), soilQ = isl ? isl.soilQ : null;
  const rs = seed * 7 + 3, p1 = hash2(1, 1, rs) * 6.283, p2 = hash2(2, 1, rs) * 6.283;
  if (isl) S = { ...S, river: false, fords: 0, lakes: 0, ponds: 0 };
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
    for (let c = 0; c < N; c++) if (isSource(type[c], c)) { d[c] = 0; near[c] = c; }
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
  const dry = nearest((t, c) => (t === DEEP || t === FORD) && !nod[c]), wet = nearest((t, c) => t !== LAND && !nod[c]);

  // what each cell can hold: open plains on the west bank, more forest on the east, richer near water
  const cap = [0, 1, 2, 3, 4].map(() => new Float32Array(N)), amt = [0, 1, 2, 3, 4].map(() => new Float32Array(N));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x, f = fbm(x * 0.06, y * 0.06, seed + 11);
    const fo = fbm(x * 0.045, y * 0.045, seed + 29) + (bank[c] === 1 ? 0.5 : bank[c] === 0 ? -0.5 : 0) * S.bankDiff * 0.3;
    fert[c] = f; forest[c] = isl ? isl.forest[c] : type[c] === LAND || type[c] === POND ? smooth(0.42, 0.68, fo) * S.forest * 2 : 0;
    if (forest[c] > 1) forest[c] = 1;
    if (nod[c] === 2) { forest[c] = 0; continue; }   // (a cliff: nothing grows, nothing to fish)
    if (type[c] === DEEP || type[c] === FORD) { cap[FISH][c] = LAYER_CAP[FISH]; amt[FISH][c] = cap[FISH][c] * 0.7; continue; }
    const k = (1 + 0.5 * S.waterBoost * Math.exp(-dry.d[c] / 5)) * (soilQ ? soilQ[c] : 1), fr = forest[c];
    cap[LOW][c] = LAYER_CAP[LOW] * (0.45 + 0.9 * f) * (1 - 0.55 * fr) * k;
    cap[SHRUB][c] = LAYER_CAP[SHRUB] * (0.3 + 0.7 * f) * (0.4 + 0.6 * (1 - Math.abs(fr - 0.5) * 2)) * k;
    cap[HIGH][c] = LAYER_CAP[HIGH] * fr * (0.5 + 0.5 * f) * k;
    cap[INSECTS][c] = LAYER_CAP[INSECTS] * (0.3 + 0.7 * f) * k;
    for (let l = 0; l < 4; l++) amt[l][c] = cap[l][c] * 0.7 * S.plants * SP;
  }
  const capSum = cap.map((a) => a.reduce((s, v) => s + v, 0));

  const world = {
    W, H, N, scale: SC, plantScale: SP, width: W * CELL, height: H * CELL, type, bank, fert, forest, cap, amt, capSum, fordRows, riverX, nod,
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
    // (the real-time lab: can a body stand here? Not in deep water or off the map; on the island not in the sea or on ground too
    // steep for its weight either (island.js). `slope` and `slowAt` are the island's: the lab's own land is flat)
    island: !!isl, islandInfo: isl ? isl.info : null, shade: isl ? isl.shade : null, soil: isl ? isl.soil : null,
    // (a flier goes anywhere: over the sea, the cliffs and the water; it never asks the ground)
    // (round thirteen, the game's maker's "Spinosaurus wades into the shallow sea to fish": a wader (a.wade, its belly's height, set only
    // when "The fisher and the flyers fish the sea" is on) may stand in the sea no deeper than that, while it goes to or fishes at its spot
    // in the shallows (a.seaSpot), and otherwise only toward shallower water, to come out)
    // (a clearing, physics.js: a flier goes round it too, as it asks no trunk or boulder on its way)
    canWalk(x, y, a) { if (x < 2 || y < 2 || x > world.width - 2 || y > world.height - 2) return false; if (a.flies) return !(isl !== null && isl.clearing !== null && inClearing(isl.clearing, x, y)); if (!isl) return type[world.cellAt(x, y)] !== DEEP;
      if (isl.canWalk(x, y, a.m)) return !(a.inW > 0) || isl.wade().depth(a.x, a.y) <= 0 || isl.wade().depth(x, y) > 0 || isl.shoreOk(x, y, a.m);   // (round twenty-seven: out of the water, only onto joined ground)
      // (round twenty-seven, "Young fishers": in the water to be safe, or after one there: no deeper than `inW`, see wade.js)
      if (a.inW > 0) { const d = isl.wade().depth(x, y); return d > 0 && d <= a.inW; }
      if (!(a.wade > 0)) return false; const d = isl.seaDepth(x, y); return d > 0 && d <= a.wade && ((a.seaSpot >= 0 && a.why === WHY_WADE) || d <= isl.seaDepth(a.x, a.y) + 0.05); },
    // (round thirteen: the sea's depth here, 0 where it is not sea)
    // (how deep a river, a lake or the sea stands there, metres: whoever lies down to sleep does it on dry ground, hunters.js)
    depthAt: (x, y) => { if (!isl) return 0; const i = Math.floor(x / land.cell), j = Math.floor(y / land.cell), f = j * land.n + i; if (i < 0 || j < 0 || i >= land.n || j >= land.n) return 0; const k = land.kind[f]; return k === 0 ? land.sea - land.height[f] : k === 5 || k === 6 ? land.water[f] - land.height[f] : 0; },
    seaDepth: (x, y) => isl ? isl.seaDepth(x, y) : 0,
    ford: () => isl ? isl.ford() : null,   // (Mathozoic Island: where one of yours too heavy to swim can wade a river, ford.js; null on the lab's own land)
    wade: () => isl ? isl.wade() : null,   // (round twenty-seven: the water a young fisher is safe in, wade.js; null on the lab's own land)
    slopeAt: (x, y) => isl ? isl.slopeAt(x, y) : 0,
    // (on the island: metres to WALK to fresh water from here (the land file's drink map), and the water it leads to; a way round)
    drinkD: (x, y, kg) => isl ? isl.drinkD(x, y, kg) : 0, waterFrom: (x, y, kg) => isl ? isl.waterFrom(x, y, kg) : null, waterRoute: (x, y, kg, open = false) => isl ? isl.waterRoute(x, y, kg, open) : null,
    findPath: (x0, y0, x1, y1, kg, open = false) => isl ? isl.findPath(x0, y0, x1, y1, kg, open) : null,
    // (round two: is the straight way open for a body of `kg`, trees and boulders too; the island's trees and boulders, filed)
    clearLine: (x0, y0, x1, y1, kg, exact = false) => isl ? isl.clearLine(x0, y0, x1, y1, kg, exact) : true, obstacles: isl ? isl.obstacles : null, clearing: isl ? isl.clearing : null,
    // (Mathozoic Island, slice 3: a built fence, fence.js; null until its first piece is put up, and then nothing here asks it)
    fence: null, fenceOn: () => (world.fence ||= isl.fenceOn()), fenceChanged: () => isl.fenceChanged(), mainAt: (x, y, kg) => isl ? isl.mainAt(x, y, kg) : true, outside: (x, y, a, ok) => isl.outside(x, y, a.m, (px, py) => world.canWalk(px, py, a) && ok(px, py)),
    onMain: (x, y, kg) => isl ? isl.onMain(x, y, kg) : true,
    // (round three: a spot in the 20 m cell c that a body of `kg` at x, y can walk to, or null; on the lab's own land the middle)
    stretchAt: (x, y, kg) => isl ? isl.stretchAt(x, y, kg) : 0,
    nearOpen: (x, y, kg) => isl ? isl.nearOpen(x, y, kg) : null,
    landAt: (x, y) => isl ? isl.landAt(x, y) : type[world.cellAt(x, y)] !== DEEP,
    reachIn: (c, x, y, kg) => isl ? isl.reachIn(c, x, y, kg) : [(c % W + 0.5) * CELL, (((c / W) | 0) + 0.5) * CELL],
    // (round twenty-five: a spot at the water's edge by the 20 m cell c that a body of `kg` at x, y can walk to and fish from, or null (island.js);
    // on the lab's own land, as before, the cell's middle)
    fishEdge: (c, x, y, kg, edge) => isl ? isl.fishEdge(c, x, y, kg, edge) : [(c % W + 0.5) * CELL, (((c / W) | 0) + 0.5) * CELL],
    isWater: (c) => { const t = type[c]; return !nod[c] && (t === DEEP || t === FORD || (t === POND && world.pondsFull)); },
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
            const K = cap[FISH][c], a = amt[FISH][c], g = LAYER_GROW[FISH] * growth * dt; if (K <= 0) continue;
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
        const sh = world.shade ? world.shade[c] : 1;
        if (nod[c] === 1) { r = SEA_BLUE[0] * (0.8 + 0.2 * sh); g = SEA_BLUE[1] * (0.8 + 0.2 * sh); b = SEA_BLUE[2] * (0.85 + 0.15 * sh); }
        else if (nod[c] === 2) { r = 96 * sh; g = 90 * sh; b = 84 * sh; }
        else if (t === DEEP) { r = 46; g = 92; b = 148; }
        else if (t === FORD) { r = 104; g = 156; b = 182; }
        else if (t === POND && world.pondsFull) { r = 70; g = 124; b = 168; }
        else {
          // bare ground (paler when dry), then each layer laid over it by how much is left
          r = 150 + 22 * dryish; g = 132 + 12 * dryish; b = 92 + 6 * dryish;
          if (t === POND) { r = 118; g = 100; b = 76; }
          // (the island's ground: sand pale, rock grey, as much as the cell holds of each)
          if (world.soil) { const sd = world.soil[c * 2], rk = world.soil[c * 2 + 1]; r += (226 - r) * sd; g += (206 - g) * sd; b += (160 - b) * sd; r += (128 - r) * rk; g += (124 - g) * rk; b += (118 - b) * rk; }
          // (the real-time lab: against what a rich cell holds at this richness of plants, so thin land still shows its green)
          const ps = world.plantScale * S.plants || 1, lo = Math.min(1, amt[LOW][c] / (LAYER_CAP[LOW] * ps)), sh = Math.min(1, amt[SHRUB][c] / (LAYER_CAP[SHRUB] * ps)) * 0.7, hi = Math.min(1, amt[HIGH][c] / (LAYER_CAP[HIGH] * ps)) * 0.9;
          r += (128 - r) * lo; g += (164 - g) * lo; b += (72 - b) * lo;
          r += (84 - r) * sh; g += (126 - g) * sh; b += (58 - b) * sh;
          r += (38 - r) * hi; g += (82 - g) * hi; b += (46 - b) * hi;
        }
        if (world.shade && !nod[c]) { r *= sh; g *= sh; b *= sh; }
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
      }
      return out;
    },
  };
  world.grow(0, 0);
  return world;
}

// (the island on the lab's 20 m cells: each sampled from the land file's fine cells under it)
const inClearing = (c, x, y) => (x - c.x) * (x - c.x) + (y - c.y) * (y - c.y) < c.r * c.r;
function sampleIsland(L, TT, clearing = null, stones = null) {
  const fc = L.cell, fn = L.n, W = Math.ceil(L.world / CELL), H = W, N = W * H, half = L.world / 2;
  const type = new Uint8Array(N), nod = new Uint8Array(N), soilQ = new Float32Array(N), soil = new Float32Array(N * 2), forest = new Float32Array(N), hgt = new Float32Array(N), shade = new Float32Array(N);
  const K = L.kind, S = L.slope;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x, i0 = Math.floor(x * CELL / fc), i1 = Math.min(fn - 1, Math.floor(((x + 1) * CELL - 0.01) / fc)), j0 = Math.floor(y * CELL / fc), j1 = Math.min(fn - 1, Math.floor(((y + 1) * CELL - 0.01) / fc));
    const n = [0, 0, 0, 0, 0, 0, 0]; let tot = 0, h = 0, walk = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const f = j * fn + i; n[K[f]]++; tot++; h += L.height[f]; if (L.walk[f]) walk++; }
    hgt[c] = h / tot;
    const sea = n[0] / tot, lake = n[6] / tot, river = n[5] / tot, land = (n[1] + n[2] + n[3] + n[4]) / tot;
    if (sea > 0.5) { type[c] = DEEP; nod[c] = 1; continue; }
    if (lake > 0.4) { type[c] = DEEP; continue; }
    if (river > 0.12 || lake > 0.15) { type[c] = FORD; continue; }
    // (ground a body can hardly walk: the cliffs; no land for plants or targets, and no drink)
    if (walk / tot < 0.3) { type[c] = DEEP; nod[c] = 2; continue; }
    type[c] = LAND;
    const l = Math.max(1, n[1] + n[2] + n[3] + n[4]); soil[c * 2] = n[1] / l; soil[c * 2 + 1] = (n[3] + n[4]) / l;
    // (how much grows: good soil in full, sand a third, rock and cliff a tenth)
    soilQ[c] = (n[2] + 0.33 * n[1] + 0.1 * (n[3] + n[4])) / l;
  }
  // (forest: the trees with a trunk, about 150 to a hectare is thick forest, 6 on a 20 m cell)
  const T = L.trees; for (let t = 0; t < T.length; t += 6) { if (T[t + 4] < 0.08) continue; const x = Math.floor((T[t] + half) / CELL), y = Math.floor((T[t + 1] + half) / CELL); if (x >= 0 && y >= 0 && x < W && y < H) forest[y * W + x] += 1 / 6; }
  for (let c = 0; c < N; c++) if (forest[c] > 1) forest[c] = 1;
  // (a hillshade, lit from the north-west, so the hills and cliffs read from above)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = y * W + x, l = hgt[y * W + Math.max(0, x - 1)], r = hgt[y * W + Math.min(W - 1, x + 1)], u = hgt[Math.max(0, y - 1) * W + x], d = hgt[Math.min(H - 1, y + 1) * W + x];
    const gx = (r - l) / (2 * CELL), gy = (d - u) / (2 * CELL); shade[c] = Math.max(0.55, Math.min(1.2, 0.95 - (gx + gy) * 0.9)); }
  // (where a body of `kg` can stand: the fine cells; a big body (over a tonne) walks ground up to 35 degrees, a middling one 38, a
  // small one 42. The land file's own rule is 30 for a big body; at 30 the dinosaur island's walkable ground falls apart into
  // three stretches a tyrant could never cross between (0.8, 0.75 and 0.4 km2), at 35 two thirds of it is one stretch)
  const slopeAt = (x, y) => { const i = Math.floor(x / fc), j = Math.floor(y / fc); return i < 0 || j < 0 || i >= fn || j >= fn ? 90 : S[j * fn + i]; };
  const canWalk = (x, y, kg) => { const i = Math.floor(x / fc), j = Math.floor(y / fc); if (i < 0 || j < 0 || i >= fn || j >= fn) return false; const f = j * fn + i, k = K[f]; if (k === 0 || k === 6) return false; return S[f] <= (kg > 1000 ? 35 : kg > 100 ? 38 : 42); };
  const seaDepth = (x, y) => { const i = Math.floor(x / fc), j = Math.floor(y / fc); if (i < 0 || j < 0 || i >= fn || j >= fn) return 0; const f = j * fn + i; return K[f] === 0 ? Math.max(0, L.sea - L.height[f]) : 0; };
  const info = { start: L.header.start, seed: L.header.seed, world: L.world, fineCell: fc, n: fn, trees: L.trees.length / 6, boulders: L.boulders.length / 5 };
  // (HOW FAR TO A DRINK, on foot, for a body of its size: like the land file's drink map, the shortest walk eight ways over the
  // fine cells it can stand on to a river, pond or lake, but by its own steepest ground (the land file's is for 30 degrees), so
  // the way to water never asks it to climb what it cannot, and never leaves it on a ledge it can walk but the map says is cut
  // off. Worked out once for each of the three sizes, when first asked for. And the way there, walking always to the neighbour
  // nearer to water)
  const NO = 1e9, drinkMaps = new Map(), lims = [42, 38, 35];
  let F = null;          // (a built fence, fence.js: null until its first piece)
  // (round twenty-four, `strict` (with "Walks find their way out" on): no step between two cells that touch only at a corner when both cells beside
  // that corner are shut (water beside it counts as open): a tyrant stood seven days at such a corner, a steep cell on one side and a trunk on the
  // other, on the way to water the map gave it, and died of thirst; a point may pass a corner, a body that wide may not)
  const sideOpen = (MK, q) => MK[q] === 1 || K[q] === 5 || K[q] === 6;
  const drinkFor = (cls, strict = false) => {
    let D = drinkMaps.get(strict ? cls + 10 : cls); if (D) return D;
    // (round three: over the same open cells as the way round, trees and boulders too, so the walk to a drink never leads into a stand
    // of trunks its body cannot pass: round two's three-horns and tyrants died of thirst a few hundred metres from water, among trees)
    const N = fn * fn, MK = maskFor(cls); D = new Float32Array(N).fill(NO);
    const hk = new Float32Array(N * 4), hv = new Int32Array(N * 4); let hn = 0;
    const push = (k, v) => { let c = hn++; hk[c] = k; hv[c] = v; while (c > 0) { const p = (c - 1) >> 1; if (hk[p] <= hk[c]) break; const tk = hk[p], tv = hv[p]; hk[p] = hk[c]; hv[p] = hv[c]; hk[c] = tk; hv[c] = tv; c = p; } };
    const pop = () => { const v = hv[0], k = hk[0]; hn--; hk[0] = hk[hn]; hv[0] = hv[hn]; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < hn && hk[l] < hk[m]) m = l; if (r < hn && hk[r] < hk[m]) m = r; if (m === c) break; const tk = hk[m], tv = hv[m]; hk[m] = hk[c]; hv[m] = hv[c]; hk[c] = tk; hv[c] = tv; c = m; } popK = k; return v; };
    let popK = 0;
    for (let f = 0; f < N; f++) if (K[f] === 5 || K[f] === 6) { D[f] = 0; push(0, f); }
    const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1], DL = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142].map((v) => v * fc);
    while (hn > 0 && hn < N * 4 - 8) { const f = pop(), d = popK; if (d > D[f]) continue; const i = f % fn, j = (f / fn) | 0;
      for (let k = 0; k < 8; k++) { const ii = i + DI[k], jj = j + DJ[k]; if (ii < 0 || jj < 0 || ii >= fn || jj >= fn) continue; const q = jj * fn + ii, kq = K[q];
        if (!MK[q]) continue; if (strict && k >= 4 && !sideOpen(MK, j * fn + ii) && !sideOpen(MK, jj * fn + i)) continue; const nd = d + DL[k]; if (nd < D[q]) { D[q] = nd; push(nd, q); } } }
    if (F !== null) F.water(MK.fence, D, strict);
    drinkMaps.set(strict ? cls + 10 : cls, D); return D; };
  const clsOf = (kg) => kg > 1000 ? 2 : kg > 100 ? 1 : 0;
  // (with a fence up, x, y is where it stands: a square across the fence from there is not near)
  const across = (x, y, i, j) => F !== null && F.crosses(x, y, (i + 0.5) * fc, (j + 0.5) * fc);
  const nearestKnown = (D, i, j, x, y) => { let b = D[j * fn + i], bi = i, bj = j; if (F !== null && b < NO && across(x, y, i, j)) b = NO; if (b < NO) return [bi, bj, b]; for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < fn && jj < fn && D[jj * fn + ii] + Math.hypot(di, dj) * fc < b && !across(x, y, ii, jj)) { b = D[jj * fn + ii] + Math.hypot(di, dj) * fc; bi = ii; bj = jj; } } return b < NO ? [bi, bj, b] : null; };
  const drinkD = (x, y, kg = 2000) => { const i = Math.floor(x / fc), j = Math.floor(y / fc); if (i < 0 || j < 0 || i >= fn || j >= fn) return 1e9; const r = nearestKnown(drinkFor(clsOf(kg)), i, j, x, y); return r ? r[2] : 1e9; };
  // (ROUND TWENTY-FOUR, with "Walks find their way out" on (`open`): every cell of the way down the drink map is a point,
  // then thinned as findPath thins its way, keeping from each point the farthest it could walk to in a straight line, so no straight
  // stretch between two points crosses ground it cannot walk. Before, every second cell was a point: round a corner of a cliff the
  // straight line between two of them could cut across it, and a small animal walked into the cliff for days)
  const waterRoute = (x, y, kg = 2000, open = false) => {
    let D = drinkFor(clsOf(kg)); let i = Math.floor(x / fc), j = Math.floor(y / fc); if (i < 0 || j < 0 || i >= fn || j >= fn) return null;
    // (with it on, the strict drink map, where it reaches from here; where it does not (water only by a corner), the drink map as before)
    let strict = false; if (open) { const D2 = drinkFor(clsOf(kg), true), s2 = nearestKnown(D2, i, j, x, y); if (s2 !== null && D2[s2[1] * fn + s2[0]] < NO) { D = D2; strict = true; } }
    const MKs = strict ? maskFor(clsOf(kg)) : null;
    // (round twenty-four, with it on: standing in a pocket the drink map cannot reach (or in a cell the map shuts), its way is out of the pocket
    // first (findPath's pocketOut), not from the nearest known cell a few cells off across the cliff that walls the pocket in)
    if (open && D[j * fn + i] >= NO) { const m = maskFor(clsOf(kg)), f = j * fn + i; if (!m[f] || m.sizes[m.comp[f]] < POCKET) { const t = pocketOut(x, y, kg, i, j); if (t !== null) return t; } }
    const st = nearestKnown(D, i, j, x, y); if (!st) return null; const pts = [], Y = F !== null ? maskFor(clsOf(kg)).fence : null; if (st[0] !== i || st[1] !== j) pts.push([(st[0] + 0.5) * fc, (st[1] + 0.5) * fc]);
    // (with it on, the middle of the cell it stands in first, as findPath's way begins: from there to the next cell is a step it can take
    // even where the straight line from a corner of its cell would clip a cliff; thinning drops it wherever a longer line is open)
    else if (open) pts.push([(i + 0.5) * fc, (j + 0.5) * fc]);
    i = st[0]; j = st[1]; let d = D[j * fn + i];
    for (let k = 0; k < 4000 && d > 0; k++) { let bi = i, bj = j, bd = d, by = null; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= fn || jj >= fn) continue; if (Y !== null && (di !== 0 || dj !== 0) && cutTo(Y, i, j, di, dj)) continue; if (strict && di !== 0 && dj !== 0 && !sideOpen(MKs, j * fn + ii) && !sideOpen(MKs, jj * fn + i)) continue; const v = D[jj * fn + ii]; if (v < bd) { bd = v; bi = ii; bj = jj; } } if (Y !== null) { const L = Y.links.get(j * fn + i); if (L !== undefined) for (const l of L) if (D[l.to] < bd) { bd = D[l.to]; bi = l.to % fn; bj = (l.to / fn) | 0; by = l; } } if (bi === i && bj === j) break; if (by !== null) pts.push(...by.pts); i = bi; j = bj; d = bd; if (open || k % 2 === 1 || d === 0) pts.push([(i + 0.5) * fc, (j + 0.5) * fc]); }
    if (d !== 0) return null; if (open) { const t = thin(maskFor(clsOf(kg)), x, y, pts); t.reached = true; return t; } pts.reached = true; return pts; };
  // (round twenty-four: a way's points thinned from x, y: from each, the farthest of the next 60 it could walk to in a straight line;
  // where none is (it stands where the map is shut, beside a trunk), the very next one, so no straight stretch is longer than a cell)
  const cutTo = (Y, i, j, di, dj) => (Y.cut[j * fn + i] >> (di === 0 ? (dj > 0 ? 2 : 3) : dj === 0 ? (di > 0 ? 0 : 1) : (di > 0 ? 4 : 6) + (dj > 0 ? 0 : 1)) & 1) === 1;
  const thin = (m, x, y, P) => { const out = []; let at = [x, y], k = -1;
    while (k < P.length - 1) { let far = k + 1; for (let j = Math.min(P.length - 1, k + 60); j > k + 1; j--) if (lineFree(m, at[0], at[1], P[j][0], P[j][1], true)) { far = j; break; } out.push(P[far]); at = P[far]; k = far; }
    return out; };
  const waterFrom = (x, y, kg) => { const r = waterRoute(x, y, kg); return r ? r[r.length - 1] : null; };
  // (A WAY ROUND, round two: on the land file's fine cells, for three sizes of body, with RMRF's path finder's rules (physics.js
  // findFine). A cell is closed to a size of body where it cannot stand (the sea, a lake, ground too steep) and where a trunk it
  // cannot walk through, or a boulder, comes nearer the cell's middle than the body's half width: a big body's way goes between
  // the trunks where there is room for it, a small one's almost anywhere. Round one: cells of two fine cells, no trees)
  const O = TT && TT.trees > 0 ? makeObstacles(L, clearing, stones) : null, masks = new Map();
  const CLS = [{ lim: 42, kg: 5, r: 0.3 }, { lim: 38, kg: 100, r: 0.55 }, { lim: 35, kg: 1000, r: 1.25 }];
  const maskFor = (cls) => { let m = masks.get(cls); if (m) return m; const C = CLS[cls], N = fn * fn; m = new Uint8Array(N);
    for (let f = 0; f < N; f++) m[f] = K[f] !== 0 && K[f] !== 6 && S[f] <= C.lim ? 1 : 0;
    if (O) for (let i = 0; i < O.n; i++) { if (!blocks(O, i, C.kg, TT)) continue; const R = O.r[i] + C.r, i0 = Math.max(0, Math.floor((O.x[i] - R) / fc)), i1 = Math.min(fn - 1, Math.floor((O.x[i] + R) / fc)), j0 = Math.max(0, Math.floor((O.y[i] - R) / fc)), j1 = Math.min(fn - 1, Math.floor((O.y[i] + R) / fc));
      for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) { const dx = (ii + 0.5) * fc - O.x[i], dy = (j + 0.5) * fc - O.y[i]; if (dx * dx + dy * dy < R * R) m[j * fn + ii] = 0; } }
    // (and which stretch of ground each cell is on: cells joined by open ground share a number, so a place on another stretch
    // (across a cliff it cannot climb, an inlet of the sea) is never searched for: the nearest place on its own stretch is)
    // (round three: joined eight ways, corners too, as the path finder now walks (findFine's `corners`) and as an animal's own walk
    // does: round two's stretches joined at corners but its paths did not, so a herd fed toward ground the path finder could never
    // reach, and stood at the pinch asking for a way that was not there)
    const comp = new Int32Array(N).fill(-1), st = new Int32Array(N); let nc = 0; const size = [];
    for (let s0 = 0; s0 < N; s0++) { if (!m[s0] || comp[s0] >= 0) continue; let sp = 0, cnt = 0; st[sp++] = s0; comp[s0] = nc;
      while (sp) { const c = st[--sp], x = c % fn, y = (c / fn) | 0; cnt++; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= fn || yy >= fn) continue; const q = yy * fn + xx; if (m[q] && comp[q] < 0) { comp[q] = nc; st[sp++] = q; } } }
      size.push(cnt); nc++; }
    let big = 0; for (let k = 1; k < nc; k++) if (size[k] > size[big]) big = k;
    m.comp = comp; m.big = big; m.sizes = size; masks.set(cls, m); if (F !== null) fenceIn(cls, m); return m; };
  // (Mathozoic Island, slice 3: A BUILT FENCE in the maps of the way round, fence.js)
  const fenceIn = (cls, m) => F.lay(cls, m, { wet: (f) => K[f] === 5 || K[f] === 6, water: (strict) => drinkMaps.get(strict ? cls + 10 : cls) });
  const fenceOn = () => { if (F === null) { F = makeFence({ n: fn, cell: fc, R: CLS.map((c) => c.r) }); for (const [cls, m] of masks) fenceIn(cls, m); } return F; }, fenceChanged = () => { WD = null; };
  const mainAt = (x, y, kg) => stretchAt(x, y, kg) === maskFor(clsOfKg(kg)).big;
  // (the free spot nearest x, y that is on the ground all the rest is joined to; ok(x, y) says whether it is free)
  const outside = (x, y, kg, ok) => { const m = maskFor(clsOfKg(kg)), i0 = Math.floor(x / fc), j0 = Math.floor(y / fc); for (let r = 1; r <= 100; r++) { const L = []; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= fn || j >= fn || m.comp[j * fn + i] !== m.big) continue; const px = (i + 0.5) * fc, py = (j + 0.5) * fc; L.push([Math.hypot(px - x, py - y), px, py]); } L.sort((a, b) => a[0] - b[0]); for (const [, px, py] of L) if (ok(px, py)) return [px, py]; } return null; };
  const clsOfKg = (kg) => kg > 1000 ? 2 : kg > 100 ? 1 : 0;
  const onMain = (x, y, kg) => { const m = maskFor(clsOfKg(kg)), i = Math.floor(x / fc), j = Math.floor(y / fc); return i >= 0 && j >= 0 && i < fn && j < fn && m.comp[j * fn + i] === m.big; };
  // (round twenty-seven: may a body come out of the water here? Only on the ground all the rest is joined to, or against a trunk or a steep bit of its edge:
  // a young fisher that swam to a patch cut off by cliffs and lakes lived there for good, and its young after it)
  const shoreOk = (x, y, kg) => { const m = maskFor(clsOfKg(kg)), i = Math.floor(x / fc), j = Math.floor(y / fc); if (i < 1 || j < 1 || i >= fn - 1 || j >= fn - 1) return false; const c = m.comp[j * fn + i]; if (c >= 0) return c === m.big;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (m.comp[(j + dj) * fn + i + di] === m.big) return true; return false; };
  // (round three: the stretch a body of `kg` standing at x, y is on: its own fine cell's, else the nearest open cell's within
  // three cells; -1 if none)
  const stretchAt = (x, y, kg) => { const m = maskFor(clsOfKg(kg)), i0 = Math.floor(x / fc), j0 = Math.floor(y / fc);
    for (let r = 0; r <= 3; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= fn || j >= fn) continue; const q = j * fn + i; if (m[q] && !across(x, y, i, j)) return m.comp[q]; }
    return -1; };
  // (round three: is it land at all (not sea, not lake), however steep)
  const landAt = (x, y) => { const i = Math.floor(x / fc), j = Math.floor(y / fc); if (i < 0 || j < 0 || i >= fn || j >= fn) return false; const k = K[j * fn + i]; return k !== 0 && k !== 6; };
  // (round three: the middle of the open fine cell nearest x, y for a body of `kg`, within `most` cells; null if none)
  const nearOpen = (x, y, kg, most = 16) => { const m = maskFor(clsOfKg(kg)), i0 = Math.floor(x / fc), j0 = Math.floor(y / fc);
    for (let r = 1; r <= most; r++) { let best = null, bd = 1e9; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= fn || j >= fn || !m[j * fn + i] || across(x, y, i, j)) continue; const px = (i + 0.5) * fc, py = (j + 0.5) * fc, d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [px, py]; } } if (best) return best; }
    return null; };
  // (round three: a spot inside the 20 m cell `c20` that a body of `kg` at x, y can walk to: the open fine cell nearest the
  // cell's middle that is on its own stretch; null if the cell holds none. A herd choosing where to feed next asks it, so it
  // never sets out for plants across a cliff it cannot climb: round two's duck-bills stood at the foot of a steep band for
  // years, starving, asking for the way to the plants on the far side)
  const reachIn = (c20, x, y, kg, W20) => { const own = stretchAt(x, y, kg); if (own < 0) return null; const m = maskFor(clsOfKg(kg)), comp = m.comp;
    const cx = (c20 % W20 + 0.5) * CELL, cy = (((c20 / W20) | 0) + 0.5) * CELL, ci = Math.floor(cx / fc), cj = Math.floor(cy / fc), R = Math.ceil(CELL / fc / 2);
    let best = null, bd = 1e9; for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= fn || j >= fn) continue; const px = (i + 0.5) * fc, py = (j + 0.5) * fc; if (Math.abs(px - cx) > CELL / 2 || Math.abs(py - cy) > CELL / 2) continue; if (comp[j * fn + i] !== own) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; best = [px, py]; } }
    return best; };
  // (is the straight way open on the fine cells for this size of body)
  const lineOpen = (m, ax, ay, bx, by) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / (fc * 0.5)); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / Math.max(1, n), y = ay + (by - ay) * k / Math.max(1, n), i = Math.floor(x / fc), j = Math.floor(y / fc); if (i < 0 || j < 0 || i >= fn || j >= fn || !m[j * fn + i]) return false; } return true; };
  // (round twenty-four: the same, cell by cell: every fine cell the straight line passes through, none skipped between samples (a
  // line sampled every half cell can cut the corner of a shut cell by most of a metre); through a corner point exactly it goes on
  // to the cell beyond, as the path finder's ways may)
  const lineExact = (m, ax, ay, bx, by) => { let i = Math.floor(ax / fc), j = Math.floor(ay / fc); const gi = Math.floor(bx / fc), gj = Math.floor(by / fc), dx = bx - ax, dy = by - ay;
    const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, tdx = dx !== 0 ? Math.abs(fc / dx) : Infinity, tdy = dy !== 0 ? Math.abs(fc / dy) : Infinity;
    let tx = dx !== 0 ? ((dx > 0 ? (i + 1) * fc - ax : ax - i * fc) / Math.abs(dx)) : Infinity, ty = dy !== 0 ? ((dy > 0 ? (j + 1) * fc - ay : ay - j * fc) / Math.abs(dy)) : Infinity;
    for (let n = 0; n < 4 * fn; n++) { if (i < 0 || j < 0 || i >= fn || j >= fn || !m[j * fn + i]) return false; if ((i === gi && j === gj) || (tx >= 1 && ty >= 1)) return true;
      if (Math.abs(tx - ty) < 1e-9) { const a1 = i + si, b1 = j + sj; if ((a1 < 0 || a1 >= fn || !m[j * fn + a1]) && (b1 < 0 || b1 >= fn || !m[b1 * fn + i])) return false;   // (round twenty-four: not between two shut cells at a corner)
        i += si; j += sj; tx += tdx; ty += tdy; } else if (tx < ty) { i += si; tx += tdx; } else { j += sj; ty += tdy; } }
    return true; };
  // (with a fence up: a square only the fence shuts is judged by the fence itself, how near the line passes it, not by the square)
  const lineFenced = (m, ax, ay, bx, by, exact) => { const Y = m.fence; return F.sees(Y.r, ax, ay, bx, by) && (exact ? lineExact : lineOpen)(Y.base, ax, ay, bx, by); };
  const lineFree = (m, ax, ay, bx, by, exact) => F !== null && m.fence !== undefined ? lineFenced(m, ax, ay, bx, by, exact) : (exact ? lineExact : lineOpen)(m, ax, ay, bx, by);
  const clearLine = (x0, y0, x1, y1, kg, exact = false) => lineFree(maskFor(clsOfKg(kg)), x0, y0, x1, y1, exact);
  // (round twenty-four, `open` ("Walks find their way out"): the thinning starts one point earlier, at the cell the
  // search began from, so where no straight line from where it stands reaches the next cells (it stands in a cell shut by a trunk
  // or a boulder, or in the corner of a ledge) its way begins at that cell, not at the cell after it, straight through what shut it)
  // (round twenty-four: the way out of a pocket, see findPath: by each lighter class in turn, the nearest cell (by a search over that
  // class's ground from si, sj) that is on a stretch of at least POCKET cells for the body's own class; null if there is none in reach)
  const POCKET = 60, OUT_KG = [50, 500];
  // (first by its own weight's ground with trees and boulders left out (rawFor): a pocket shut only by the margin the map keeps round a
  // trunk, which a body can pass beside, as its walk steps round trunks; a raptor stood seven days in a pocket of two cells so, shut by
  // a trunk on the only way out, and died of thirst. Then by each lighter class's ground)
  const raws = new Map(), rawFor = (cls) => { let m = raws.get(cls); if (m) return m; const lim = CLS[cls].lim, N = fn * fn; m = new Uint8Array(N); for (let f = 0; f < N; f++) m[f] = K[f] !== 0 && K[f] !== 6 && S[f] <= lim ? 1 : 0; raws.set(cls, m); return m; };
  const outOf = (cls, si, sj) => { const m = maskFor(cls); for (let c = cls; c >= 0; c--) { const m2 = c === cls ? rawFor(cls) : maskFor(c), s = si + sj * fn, Y = F !== null ? maskFor(c).fence : null; if (!m2[s]) continue;
      const prev = new Map([[s, -1]]), q = [s]; let hit = -1;
      for (let h = 0; h < q.length && q.length < 20000; h++) { const f = q[h]; if (m[f] && m.sizes[m.comp[f]] >= POCKET) { hit = f; break; } const i = f % fn, j = (f / fn) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= fn || jj >= fn || (Y !== null && (di !== 0 || dj !== 0) && cutTo(Y, i, j, di, dj))) continue; const g = jj * fn + ii; if (m2[g] && !prev.has(g)) { prev.set(g, f); q.push(g); } } }
      if (hit < 0) continue; const P = []; for (let f = hit; f >= 0; f = prev.get(f)) P.push([(f % fn + 0.5) * fc, (((f / fn) | 0) + 0.5) * fc]); P.reverse(); return { m2, P, kg: c === cls ? 0 : OUT_KG[c] }; }
    return null; };
  const asRaw = (m2, m) => ({ fence: { r: m.fence.r, base: m2 } });          // (the bare ground, with the fence on it)
  const pocketOut = (x0, y0, kg, si, sj) => { const out = outOf(clsOfKg(kg), si, sj); if (out === null) return null; const t = thin(out.m2.fence === undefined && F !== null ? asRaw(out.m2, maskFor(clsOfKg(kg))) : out.m2, x0, y0, out.P); t.reached = false; t.outKg = out.kg; return t; };
  // (round twenty-seven: THE WAY between two open cells of a class's ground, cell by cell. The ground
  // never changes in a run, so a way asked for again is the one found before: the last KEPT_WAYS are kept, for each class)
  const KEPT_WAYS = 2048;
  const joined4 = (m) => { const N = fn * fn, C = new Int32Array(N).fill(-1), st = new Int32Array(N); let nc = 0;   // (the ground joined by its cells' sides alone: what a walk that never slips between two cells at a corner can get to)
    for (let s0 = 0; s0 < N; s0++) { if (!m[s0] || C[s0] >= 0) continue; let sp = 0; st[sp++] = s0; C[s0] = nc;
      while (sp) { const c = st[--sp], x = c % fn; if (x > 0 && m[c - 1] && C[c - 1] < 0) { C[c - 1] = nc; st[sp++] = c - 1; } if (x < fn - 1 && m[c + 1] && C[c + 1] < 0) { C[c + 1] = nc; st[sp++] = c + 1; } if (c >= fn && m[c - fn] && C[c - fn] < 0) { C[c - fn] = nc; st[sp++] = c - fn; } if (c < N - fn && m[c + fn] && C[c + fn] < 0) { C[c + fn] = nc; st[sp++] = c + fn; } }
      nc++; }
    return C; };
  const coarse = (m, s, e) => { const C = m.coarse || (m.coarse = F !== null ? piecesOf(fn, m, m.fence) : piecesOf(fn, m)); return alongPieces(C, s, e) ? C : null; };
  const ready = (m) => { if (m.ways8 === undefined) { m.ways8 = waysOf(fn, m, true); m.ways4 = null; m.kept = new Map(); if (F !== null) F.ways(m.fence, m.ways8); } return m; };
  const wayOn = (m, si, sj, gi, gj, open) => {
    ready(m);
    const links = F !== null && m.fence.links.size ? m.fence.links : null;
    // (`routeCoarse`: over the coarse map first (physics.js piecesOf), and for a place it cannot get to, to the nearest it can; 0 is as before)
    const near = TT.routeCoarse > 0, by = near ? 1 : 0; if (m.keptBy !== by) { m.keptBy = by; m.kept.clear(); }
    const key = ((sj * fn + si) * fn * fn + gj * fn + gi) * 2 + (open ? 1 : 0), had = m.kept.get(key); if (had !== undefined) return had;
    // (round twenty-four, with "Walks find their way out" on: first a way that never steps between two cells at a corner beside a shut one, as a
    // wide body cannot; only where there is none, one that does, as before)
    let p = null; if (open) { if (m.ways4 === null) { m.ways4 = waysOf(fn, m, false); m.comp4 = joined4(m); if (F !== null) { F.ways4(m.fence, m.ways4); F.comp4(m.fence, m.comp4); } } const own = m.comp4[sj * fn + si], least = leastTo(fn, m.comp4, own, gi, gj);
      if (near && least > 0) { const c = nearestTo(fn, m.comp4, own, gi, gj, si, sj); p = findFine(fn, m.ways4, si, sj, c % fn, (c / fn) | 0, { goalR: 0, links, ...coarse(m, sj * fn + si, c) }); if (p !== null) { p.reached = false; if (octileOf(si - gi, sj - gj) - octileOf(p[p.length - 1] % fn - gi, ((p[p.length - 1] / fn) | 0) - gj) < 0.5) p = null; } }
      else p = findFine(fn, m.ways4, si, sj, gi, gj, { least, links, ...(near ? coarse(m, sj * fn + si, gj * fn + gi) : null) }); }
    if (p === null) p = findFine(fn, m.ways8, si, sj, gi, gj, { links });
    const way = p === null ? null : { cells: Int32Array.from(p), reached: p.reached };
    if (m.kept.size >= KEPT_WAYS) m.kept.delete(m.kept.keys().next().value);
    m.kept.set(key, way); return way; };
  const throughGaps = (Y, C, P) => { const out = []; for (let k = 0; k < C.length; k++) { if (k > 0) { const L = Y.links.get(C[k - 1]), l = L !== undefined && (Math.abs(C[k] % fn - C[k - 1] % fn) > 1 || Math.abs(((C[k] / fn) | 0) - ((C[k - 1] / fn) | 0)) > 1 || cutTo(Y, C[k - 1] % fn, (C[k - 1] / fn) | 0, C[k] % fn - C[k - 1] % fn, ((C[k] / fn) | 0) - ((C[k - 1] / fn) | 0))) ? L.find((q) => q.to === C[k]) : undefined; if (l !== undefined) out.push(...l.pts); } out.push(P[k]); } return out; };
  const findPath = (x0, y0, x1, y1, kg, open = false) => {
    const m = maskFor(clsOfKg(kg)), comp = m.comp, ci = (v) => Math.max(0, Math.min(fn - 1, Math.floor(v / fc)));
    let si = ci(x0), sj = ci(y0), gi = ci(x1), gj = ci(y1);
    // (its own stretch: the open cell nearest where it stands; then the goal, or the nearest cell of that stretch to it)
    const near = (i, j, want, most, x = NaN, y = 0) => { for (let r = 0; r <= most; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= fn || jj >= fn) continue; const q = jj * fn + ii; if (m[q] && (want < 0 || comp[q] === want) && !(F !== null && x === x && across(x, y, ii, jj))) return [ii, jj]; } return null; };
    const s0 = near(si, sj, -1, 12, x0, y0); if (!s0) return null; [si, sj] = s0; const own = comp[sj * fn + si];
    if (F !== null && across(x1, y1, gi, gj)) { const g0 = near(gi, gj, own, 3, x1, y1); if (g0) [gi, gj] = g0; }          // (its goal's square has its middle across the fence)
    const reachable = comp[gj * fn + gi] === own;
    // (round twenty-four, `open`: OUT OF A POCKET. It stands on a stretch of under POCKET cells for its weight and where it wants to go
    // is not on it: it walked onto that ledge while lighter (a tonne-class body may stand on 35 degrees, a lighter one 38 or 42) or
    // was shoved there, and has grown past it. Its way out is by the lighter body's ground, to the nearest cell of a stretch of its own
    // weight that is not such a pocket; the way says what weight it walks by (`outKg`) and that it is not where it wanted (reached
    // false), so it thinks again from there. A tyrant stood 17 days on one cell of a ledge so, and died of thirst)
    if (open && !reachable && m.sizes[own] < POCKET) { const t = pocketOut(x0, y0, kg, si, sj); if (t !== null) return t; }
    if (!reachable) { const g0 = near(gi, gj, own, 60); if (!g0) { const r = []; r.reached = false; return r; } [gi, gj] = g0; }
    // (round twenty-four, with it on: first a way that never steps between two cells at a corner beside a shut one, as a wide body cannot;
    // only where there is none, one that does, as before)
    const way = wayOn(m, si, sj, gi, gj, open); if (way === null) return null;
    // (thinned: from each point it keeps the farthest point of the path it could walk to in a straight line, over the fine cells)
    let P = Array.from(way.cells, (q) => [(q % fn + 0.5) * fc, (((q / fn) | 0) + 0.5) * fc]); if (F !== null && m.fence.links.size) P = throughGaps(m.fence, way.cells, P); if (open) { const t = thin(m, x0, y0, P); t.reached = way.reached && reachable; return t; }
    const pts = [];
    let at = [x0, y0], k = 0;
    while (k < P.length - 1) { let far = k + 1; for (let j = Math.min(P.length - 1, k + 60); j > k + 1; j--) if (lineFree(m, at[0], at[1], P[j][0], P[j][1], false)) { far = j; break; } pts.push(P[far]); at = P[far]; k = far; }
    if (!pts.length && P.length) pts.push(P[P.length - 1]);
    pts.reached = way.reached && reachable; return pts; };
  // (ROUND TWENTY-FIVE, "Fishers go to fish they can reach" (`fishReach`): where a body of `kg` standing at x, y can fish the water in the
  // 20 m cell `c20` from: the open fine cell on its own stretch, in that cell or one of the eight beside it (so the fish are within the
  // reach it fishes from), within `edge` m of the water by its own drink map, nearest the cell's middle; null where there is none. A
  // fisher set out along the shore for the middle of a fished cell out in the water, a spot it could never stand on; one step from
  // the edge it was sent back to the nearest water, and went to and fro so for a day and more)
  const fishEdge = (c20, x, y, kg, edge) => { const own = stretchAt(x, y, kg); if (own < 0) return null; const cls = clsOf(kg), m = maskFor(cls), D = drinkFor(cls);
    const cx = (c20 % W + 0.5) * CELL, cy = (((c20 / W) | 0) + 0.5) * CELL, i0 = Math.max(0, Math.floor((cx - 1.5 * CELL) / fc)), i1 = Math.min(fn - 1, Math.floor((cx + 1.5 * CELL - 0.01) / fc)),
      j0 = Math.max(0, Math.floor((cy - 1.5 * CELL) / fc)), j1 = Math.min(fn - 1, Math.floor((cy + 1.5 * CELL - 0.01) / fc));
    let best = null, bd = 1e18; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const f = j * fn + i; if (!m[f] || m.comp[f] !== own || !(D[f] <= edge)) continue;
      const px = (i + 0.5) * fc, py = (j + 0.5) * fc, d = (px - cx) * (px - cx) + (py - cy) * (py - cy); if (d < bd) { bd = d; best = [px, py]; } }
    return best; };
  let FD = null; const ford = () => FD || (FD = makeFord(L, { cells: (kg) => { const m = ready(maskFor(clsOfKg(kg))); m.links = F !== null && m.fence.links.size ? m.fence.links : null; return m; }, line: (x0, y0, x1, y1, kg) => clearLine(x0, y0, x1, y1, kg, true) }));
  let WD = null; const wade = () => WD || (WD = makeWade(L, maskFor));
  return { clearing: clearing ? { x: clearing.x + half, y: clearing.z + half, r: clearing.r + CLEAR_WALK } : null, W, H, type, nod, soilQ, soil, forest, shade, slopeAt, canWalk, seaDepth, wade, ford, drinkD, waterFrom, waterRoute, findPath, onMain, shoreOk, stretchAt, nearOpen, landAt, reachIn: (c20, x, y, kg) => reachIn(c20, x, y, kg, W), fishEdge, clearLine, obstacles: O, info, fenceOn, fenceChanged, mainAt, outside };
}
