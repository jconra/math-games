// HERDS OF DEER ON SOME OF THE WORLDS: THE PLAIN RULES (no three.js, no page: the tests run it in node; the drawing is
// src/planet/herds.js). The game's maker, 2026-11-30, of the worlds: "Some could even have some deer or something too",
// and of small herds of Mathwood Valley's own deer and stag, recoloured for each world, grazing on a couple of the grass
// worlds, looking up when you come near and trotting off: "Yeah the deer idea sounds good."
//
// MATHWOOD'S OWN DEER, THEIR WAYS: how they graze, look about and amble, when heads come up, when they bolt, how far and
// how fast, how long they stand after, and the ways round what is in the way are Mathwood Valley's very numbers
// (mathwood-valley/src/deerways.js, which its own herds read too: src/deer.js), and the steps below are deer.js's own,
// followed line for line. Not deer.js itself: its herds are tied to its valley (their homes are its survey's, kept off its
// town square, its pasture, its farm; its photographs job poses one), and the planet's ground repeats every 2 km, so
// every distance here is the shortest way round it (land.js wrapD). What is the planet's own:
//   - WHICH WORLDS (HERD_WORLDS, by kind and colour set): the Pond meadow, the Lake meadow and the Earth-coloured
//     meadow, the worlds that get water. No other, and never the moon.
//   - WHERE THEY LIVE (herdHomes): 4 to 7 herds, a stag and 2 to 4 does each, from the seed (the same seed, the same
//     herds): on open, gentle ground where plants grow, away from the trees, the mesas and spires, the rock, the water
//     and the landing place; one of them within sight of the ramp's foot (`ramp` metres from the landing place's middle).
//   - WHERE A HOOF MAY GO (canStand): not up a cliff or a mesa's or spire's side (too steep), not on rock, not in a
//     tree's trunk, not in water deeper than a hoof (land.waterAt / land.surfaceAt, once the land has them), not on the
//     landing place, the wreck, the pods or under the ship set down.
//   - THE SHIP: coming down near a herd (in the air, lower than `ship.low` over the ground, and within `ship.near`
//     metres) sends them off; further off, within `ship.look`, heads come up and follow it down (so the herd by the
//     ramp's foot is still there when she steps out); nothing goes within `ship.under` metres of it while it is that
//     low, nor near where it stands.
//   - A HERD CHASED FAR DRIFTS HOME: once settled more than `leash` from home, its drifts are a stretch toward home.
//   - NOT SOLID: nothing here is felt by anybody's walking (src/planet/onfoot.js never hears of them).
//   - CHEAP, Mathwood's way (`far`, `mid`, `midEvery`, `shadow`), stepped every frame only within `near` (HERDS),
//     thinned by the quality level (HERD_QUALITY).
//
//   herdWorld(seed, kind)               the world's entry in HERD_WORLDS ({ coat }), or null: no herds there
//   herdHomes(land)                     [{ id, x, z, does }] the herds' homes, from the seed
//   makeHerdsPlan(land, { rand })       the herds and their steps:
//     P.herds [{ id, home, mid, state, deer: [{ kind, x, z, h, v, task, ... }], show, every, shadows, dist }]
//     P.step(dt, { at, speed, eye, ship, quality })   each frame: at (the player's feet on foot, else null), speed m/s,
//                                         eye (the camera), ship ({ x, y, z } where the ship is, or null)
//     P.scare(H, x, z)                    that herd bolts away from (x, z) now (the lab's row, the rigs)
//     P.nearest(at)                       the nearest herd;  P.canStand(x, z);  P.state()
import { DEER_WAYS, DEER_TASKS, DEER_VEER } from '../../../mathwood-valley/src/deerways.js';
import { rng, subSeed } from './noise.js';
import { wrapD, TREE_STRIDE, LANDING } from './land.js';
import { kindOf, worldOf } from './kinds.js';
import { wreckSite } from './wreck.js';

// THE WORLDS WITH HERDS: '<kind>:<colour set>' or '<kind>:earth'; coat: which of the world's leaf colours the coat is
// turned to (the one furthest round from the grass's, so they stand out from it as its plants do), or null for Earth's
// colours (the deer as they are); sat: how much of the coat's colour is kept, where not COAT.sat (src/planet/herds.js)
export const HERD_WORLDS = {
  'meadow:0': { coat: 2, sat: 0.45 },   // the Pond meadow (purple grass, teal sky): a soft teal-grey ("not quite so blue")
  'meadow:3': { coat: 2 },        // the Lake meadow (blue grass, golden sky)
  'meadow:earth': { coat: null }, // the Earth-coloured meadow
};
export function herdWorld(seed, K = kindOf(seed)) {
  if (!K || !K.air || !K.worlds) return null;
  const W = worldOf(seed, K);
  return HERD_WORLDS[`${K.id}:${W.familiar ? 'earth' : W.look}`] || null;
}

// THE PLANET'S OWN NUMBERS (metres, degrees, seconds)
//   count, does     how many herds a world has, how many does a stag has
//   ramp            the one herd within sight of the ramp's foot: this far from the landing place's middle; sight: how
//                   far over the ground the line of sight to it keeps, asked in turn (the first the ground allows)
//   apart           herds' homes at least this far apart
//   home            a home: no steeper than `slope`, plants growing (`growth`), no tree within `trees`, clear of a mesa
//                   or spire by `raised` past its own reach, no rock past `rock`
//   steep           the steepest ground a deer stands or walks on; `rock` the rockiest
//   trunk           how near a tree's middle a deer may come (its trunk, and its own body's half)
//   hoof            water no deeper than this (once the land knows where its water is)
//   pad             nothing within this of where the ship stands (the landing place's middle, or where it came down),
//                   and a settling herd stays `padKeep` off it
//   ship            low: the ship this low over the ground (and `air` or more, and dropping at `drop` m/s, held
//                   `hold` s: coming down, not standing nor held up over the land), near:
//                   within this, sends them off; look: within this, heads come up and watch it; under: and nothing
//                   comes within this of it
export const HERDS = {
  count: [4, 7], does: [2, 4], ramp: [45, 110], sight: [1.6, 1.2, 0.8, 0.3], apart: 170,
  home: { slope: 13, growth: 0.2, trees: 9, raised: 25, rock: 0.35 },
  steep: 27, rock: 0.6, trunk: 1.3, hoof: 0.12, pad: LANDING.flat + 6, padKeep: 60,
  ship: { low: 45, air: 2, near: 50, look: 140, under: 28, drop: 0.6, hold: 3 },
  // (Mathwood steps a herd's clips every frame out to `mid` (80 m); on a phone's budget (a herd in view within +0.3 ms
  // of the view without, the processor slowed four times) every frame only within `near`, every `nearEvery` frames out
  // to `mid`, and Mathwood's every third past it)
  near: 30, nearEvery: 2,   // (a herd on the move; grazing, one step less often: every second frame near, then every third)
  // the ramp's herd: `rampTiers` [least, most degrees off the way to the wreck, nearest, farthest metres from the
  // landing place's middle], asked in turn; at least `fromFoot` metres (round two, in the game: on these lush worlds
  // the plants past the landing place's own short ones, 1.5 to 6 m tall, hid a herd 55 to 80 m off from her eyes: so
  // it grazes just past them, 45 m on)
  // from the ramp's foot; seen
  // from `foot` metres toward the wreck; not behind the wreck (`clearOfWreck` from the line of sight); it bolts from the
  // ship only within `rampBolt` (the ship's straight distance, its height in it; others: ship.near across the ground),
  // else it looks up and watches it down
  foot: 8, fromFoot: 45, rampTiers: [[35, 105, 45, 80], [25, 125, 45, 110], [25, 125, 45, 140], [12, 150, 45, 150]], clearOfWreck: 24, rampBolt: 30,
};
// per quality level: how many of the nearest herds are drawn and stepped; whether any casts a shadow, and within how
// many metres; the most animals a herd has (round two, for a phone's frame: the stag and at most 2 does on low, 3 on
// medium; the herds' homes are the same on every level); how far off a herd is still drawn (low: the nearest herd only)
export const HERD_QUALITY = {
  low: { herds: 1, shadows: false, shadowAt: 0, most: 3, far: DEER_WAYS.far },
  medium: { herds: 7, shadows: true, shadowAt: 25, most: 4, far: DEER_WAYS.far },
  high: { herds: 7, shadows: true, shadowAt: 30, most: 5, far: DEER_WAYS.far },
};
const D0 = DEER_WAYS;
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ── WHERE A HOOF MAY GO ──────────────────────────────────────────────────────────────────────────────────────────
// the trees by squares of `cell` metres, for asking what is near a spot quickly (they repeat with the ground)
function treeGrid(land, cell = 16) {
  const P = land.width, n = Math.round(P / cell), grid = new Map(), A = land.trees || [];
  for (let k = 0; k + TREE_STRIDE <= A.length; k += TREE_STRIDE) {
    const x = A[k], z = A[k + 2], i = ((Math.floor((x + P / 2) / cell) % n) + n) % n, j = ((Math.floor((z + P / 2) / cell) % n) + n) % n;
    const key = j * n + i; (grid.get(key) || grid.set(key, []).get(key)).push(x, z);
  }
  // the nearest tree's middle to (x, z), looked for out to one square round
  return (x, z) => {
    const i0 = Math.floor((wrapD(x, P) + P / 2) / cell), j0 = Math.floor((wrapD(z, P) + P / 2) / cell);
    let best = Infinity;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const L = grid.get((((j0 + dj) % n) + n) % n * n + (((i0 + di) % n) + n) % n); if (!L) continue;
      for (let q = 0; q < L.length; q += 2) best = Math.min(best, Math.hypot(wrapD(L[q] - x, P), wrapD(L[q + 1] - z, P)));
    }
    return best;
  };
}
// how deep the water is at a spot (0 where there is none, or the land cannot say yet)
export function waterDepth(land, x, z) {
  // (land.waterAt: the water's HEIGHT there, -Infinity where there is none; its depth is that less the ground's)
  if (typeof land.waterAt === 'function') { const w = land.waterAt(x, z); return typeof w === 'number' && Number.isFinite(w) ? Math.max(0, w - land.heightAt(x, z)) : 0; }
  if (typeof land.surfaceAt === 'function') { const s = land.surfaceAt(x, z); if (typeof s === 'number' && Number.isFinite(s)) return Math.max(0, s - land.heightAt(x, z)); }
  return 0;
}
// where the ship stands, or will: where it really came down (land.start), else the landing place's middle
const padOf = (land) => land.start || land.landing;
// can a deer stand here? (ship: where the ship is now, or null)
export function standTest(land, nearTree = treeGrid(land)) {
  const P = land.width;
  return (x, z, ship = null) => {
    if (land.slopeAt(x, z) > HERDS.steep) return false;
    if (land.rockAt(x, z) > HERDS.rock) return false;
    if (land.landingAt(x, z) >= 0.999) return false;                  // (the wreck, the pods and the ways to them)
    const S = padOf(land); if (Math.hypot(wrapD(x - S.x, P), wrapD(z - S.z, P)) < HERDS.pad) return false;
    if (ship && ship.low && Math.hypot(wrapD(x - ship.x, P), wrapD(z - ship.z, P)) < HERDS.ship.under) return false;
    if (waterDepth(land, x, z) > HERDS.hoof) return false;
    if (nearTree(x, z) < HERDS.trunk) return false;
    return true;
  };
}

// ── WHERE THEY LIVE ──────────────────────────────────────────────────────────────────────────────────────────────
export function herdHomes(land, { nearTree = treeGrid(land) } = {}) {
  const K = land.kind, entry = herdWorld(land.seed, K); if (!entry) return [];
  const R = rng(subSeed(land.seed, 'herds')), P = land.width, L = land.landing, stand = standTest(land, nearTree), H0 = HERDS.home;
  const n = HERDS.count[0] + Math.floor(R() * (HERDS.count[1] - HERDS.count[0] + 1));
  const raised = land.raised || [];
  const homeOk = (x, z, near = HERDS.ramp[0]) => {
    if (land.slopeAt(x, z) > H0.slope || land.growthAt(x, z) < H0.growth || land.rockAt(x, z) > H0.rock) return false;
    if (nearTree(x, z) < H0.trees) return false;
    for (const f of raised) if (Math.hypot(wrapD(x - f.x, P), wrapD(z - f.z, P)) < (f.reach || f.r) + H0.raised) return false;
    // (the ground the herd grazes over: its middle and a ring round it a deer's spread out, all fit to stand on)
    if (!stand(x, z) || waterDepth(land, x, z) > 0) return false;
    for (let a = 0; a < 8; a++) { const r = D0.spread + 2, px = x + Math.cos(a * Math.PI / 4) * r, pz = z + Math.sin(a * Math.PI / 4) * r; if (!stand(px, pz) || waterDepth(land, px, pz) > 0) return false; }
    return Math.hypot(wrapD(x - L.x, P), wrapD(z - L.z, P)) >= near - 1;
  };
  // THE SHIP'S WAY DOWN, THE MEDIC AND THE WRECK (round two: on about one world in six the Medic's own way down,
  // src/rescue.js plot, passed within 50 m of the ramp's herd and sent it off out of sight; and from the ramp's foot,
  // on the wreck's side of the Medic, a herd on the far side stood behind the Medic's own hull). The Medic comes in from
  // the side away from the wreck's site and sets down side on, its ramp toward the pods beside the wreck: so the ramp's
  // herd lives to one side of the way to the wreck, `window` degrees off it (never on the way in behind, which is also
  // behind the Medic), not where the wreck stands between it and the ramp's foot (`clearOfWreck` metres from the line of
  // sight), and is seen from the ramp's foot (`foot` metres from the landing place's middle toward the wreck). The
  // wreck's site is the land's own (wreck.js wreckSite), whether a wreck is there or not
  let site = null; try { site = wreckSite(land, land.seed); } catch (e) { site = null; }
  const toW = site ? (() => { const wx = wrapD(site.x - L.x, P), wz = wrapD(site.z - L.z, P), wl = Math.hypot(wx, wz) || 1; return { x: wx / wl, z: wz / wl, d: wl }; })() : null;
  const foot = toW ? { x: L.x + toW.x * HERDS.foot, z: L.z + toW.z * HERDS.foot } : { x: L.x, z: L.z };
  const segD = (px, pz, ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1, u = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)); return Math.hypot(px - ax - u * vx, pz - az - u * vz); };
  const rampOk = (x, z, win) => {
    if (!toW) return true;
    const hx = L.x + wrapD(x - L.x, P), hz = L.z + wrapD(z - L.z, P), ax = hx - L.x, az = hz - L.z, al = Math.hypot(ax, az) || 1;
    const off = Math.acos(Math.max(-1, Math.min(1, (ax * toW.x + az * toW.z) / al))) * 180 / Math.PI;
    if (off < win[0] || off > win[1] || Math.hypot(hx - foot.x, hz - foot.z) < HERDS.fromFoot) return false;
    return segD(L.x + toW.x * toW.d, L.z + toW.z * toW.d, foot.x, foot.z, hx, hz) >= HERDS.clearOfWreck;
  };
  const homes = [];
  const far = (x, z) => homes.every((h) => Math.hypot(wrapD(x - h.x, P), wrapD(z - h.z, P)) >= HERDS.apart);
  const add = (x, z) => homes.push({ id: 'herd' + (homes.length + 1), x: wrapD(x, P), z: wrapD(z, P), does: HERDS.does[0] + Math.floor(R() * (HERDS.does[1] - HERDS.does[0] + 1)) });
  // the one by the ramp's foot first: within its band of the landing place's middle, any way round, and in sight from
  // there: no rise of the ground between a person's eyes there and the deer's backs, and out past the knee-high plants
  // round her feet (land.js CLEARING) the line of sight well over the ground, so the plants out there do not hide them
  // (the first pictures: a herd 120 m off on open ground, hidden behind the reeds 50 m out). Asked of the ground as
  // much as it can give: `sight` metres over it, then less; of the spots found, the one with the fewest plants growing
  // between her and them (the land's growth along the line), the nearer winning a tie
  // (asked in turn: the window to one side, then wider; at each, the line of sight as high over the ground as it can be)
  // (and on the few worlds whose landing place sits in a hollow, wider round and further out)
  for (const [win, over, r0, r1] of HERDS.rampTiers.flatMap(([w0, w1, r0, r1]) => HERDS.sight.map((o) => [[w0, w1], o, r0, r1]))) {
    if (homes.length) break;
    let best = null;
    for (let t = 0, found = 0; t < 1500 && found < 40; t++) {
      const a = R() * Math.PI * 2, r = r0 + R() * (r1 - r0), x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r;
      if (!homeOk(x, z, r0) || !rampOk(x, z, win) || !inSight(land, foot.x, foot.z, x, z, { over })) continue;
      found++;
      // (from the ramp's foot; the nearer the better too: the plants between hide less of a herd 60 m off than 110)
      const fx = L.x + wrapD(x - L.x, P) - foot.x, fz = L.z + wrapD(z - L.z, P) - foot.z, fl = Math.hypot(fx, fz) || 1;
      let g = 0, k = 0; for (let s = 22; s < fl - 4; s += 4, k++) g += land.growthAt(foot.x + fx / fl * s, foot.z + fz / fl * s);
      const score = (k ? g / k : 0) + fl * 0.006;
      if (!best || score < best.score) best = { x, z, score };
    }
    if (best) add(best.x, best.z), homes[0].ramp = true;
  }
  // (none in sight: the first fit home in that band, over a rise)
  if (!homes.length) for (let t = 0; t < 600; t++) {
    const a = R() * Math.PI * 2, r = HERDS.ramp[0] + R() * (HERDS.ramp[1] - HERDS.ramp[0]), x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r;
    if (homeOk(x, z) && rampOk(x, z, HERDS.rampTiers[HERDS.rampTiers.length - 1])) { add(x, z); homes[0].ramp = true; break; }
  }
  // then the rest, anywhere over the ground
  for (let t = 0; t < 4000 && homes.length < n; t++) {
    const x = (R() - 0.5) * P, z = (R() - 0.5) * P;
    if (far(x, z) && homeOk(x, z)) add(x, z);
  }
  return homes;
}

// whether a deer's back at (x1, z1) can be seen by someone standing at (x0, z0): the ground between stays `clear` metres
// under the line from a person's eyes (1.7 m) to the deer's back (`back` m over its ground)
// (over: how far the line stays over the ground between `near` metres from the eyes and a few metres short of the deer)
export function inSight(land, x0, z0, x1, z1, { eye = 1.7, back = 1.1, clear = 0.3, over = clear, near = 28 } = {}) {
  const d = Math.hypot(x1 - x0, z1 - z0), y0 = land.heightAt(x0, z0) + eye, y1 = land.heightAt(x1, z1) + back, n = Math.max(4, Math.ceil(d / 3));
  for (let i = 1; i < n; i++) {
    const t = i / n, s = t * d, need = s > near && s < d - 6 ? over : clear;
    if (land.heightAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) > y0 + (y1 - y0) * t - need) return false;
  }
  return true;
}

// ── THE HERDS AND THEIR STEPS (src/deer.js's own, on the planet) ─────────────────────────────────────────────────
export function makeHerdsPlan(land, { rand = Math.random, most = Infinity } = {}) {
  const P = land.width, nearTree = treeGrid(land), stand = standTest(land, nearTree);
  const rr = (a, b) => a + rand() * (b - a);
  const dxz = (ax, az, bx, bz) => Math.hypot(wrapD(ax - bx, P), wrapD(az - bz, P));
  let ship = null;   // { x, y, z, low } this frame
  const free = (x, z) => stand(x, z, ship);
  // (the way there: the ground alone, not the ship's reach, which a herd under it has to cross to get out)
  function clear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / 4));
    for (let i = 1; i <= n; i++) { const t = i / n; if (!stand(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; }
    return true;
  }
  // (a herd settles no nearer the ship's place than padKeep)
  const offPad = (x, z) => { const S = padOf(land); return dxz(x, z, S.x, S.z) >= HERDS.padKeep && (!ship || !ship.low || dxz(x, z, ship.x, ship.z) >= HERDS.ship.near); };
  const pickTask = () => { let r = rand() * DEER_TASKS.reduce((s, t) => s + t[1], 0); for (const t of DEER_TASKS) if ((r -= t[1]) <= 0) return t[0]; return 'Idle'; };

  const herds = herdHomes(land, { nearTree }).map((def) => {
    const H = { id: def.id, ramp: !!def.ramp, home: { x: def.x, z: def.z }, mid: { x: def.x, z: def.z }, state: 'calm', t: 0, deer: [], alertFrom: 0, moveT: rr(20, 40), fleeFrom: null, faceT: 0,
      dist: 1e9, show: false, every: 1, shadows: false, flight: 0 };
    const kinds = ['stag', ...Array.from({ length: Math.max(0, Math.min(def.does, most - 1)) }, () => 'deer')];
    kinds.forEach((kind, i) => {
      const ang = (i / kinds.length) * Math.PI * 2 + rr(-0.4, 0.4), r = i === 0 ? rr(0, 2) : rr(2, D0.spread);
      const off = { x: Math.cos(ang) * r, z: Math.sin(ang) * r };
      let x = def.x + off.x, z = def.z + off.z;
      if (!free(x, z)) { x = def.x; z = def.z; }
      H.deer.push({ kind, i, x, z, h: rr(-Math.PI, Math.PI), v: 0, want: 0, goal: null, off, task: 'Eating', taskT: rr(0, 6), face: null, arrived: true, giveUp: 0, goalT: 0 });
    });
    return H;
  });

  // a fright (bolt) or a calm walk off: away from (fx, fz), toward home if it has strayed far
  // (from the ship: far enough to settle out of its reach, `ship.near` and more)
  function run(H, fx, fz, bolt, fromShip = false) {
    let ax = wrapD(H.mid.x - fx, P), az = wrapD(H.mid.z - fz, P); const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    const hx = wrapD(H.home.x - H.mid.x, P), hz = wrapD(H.home.z - H.mid.z, P), hl = Math.hypot(hx, hz);
    if (hl > D0.leash) { ax = ax * 0.4 + (hx / hl) * 0.6; az = az * 0.4 + (hz / hl) * 0.6; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; }
    const base = Math.atan2(ax, az), far = fromShip ? rr(HERDS.ship.near + 15, HERDS.ship.near + 40) : bolt ? rr(D0.run[0], D0.run[1]) : rr(40, 60);
    let dest = null;
    for (const turn of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.5, -1.5]) {
      for (const k of [1, 0.7, 0.45]) {
        const a = base + turn, x = H.mid.x + Math.sin(a) * far * k, z = H.mid.z + Math.cos(a) * far * k;
        if (!offPad(x, z)) continue;
        if (free(x, z) && clear(H.mid.x, H.mid.z, x, z)) { dest = { x, z }; break; }
      }
      if (dest) break;
    }
    // (boxed in: a short dash, if it can stand there; else where it is)
    if (!dest) { const x = H.mid.x + ax * 20, z = H.mid.z + az * 20; dest = free(x, z) ? { x, z } : { x: H.mid.x, z: H.mid.z }; }
    H.state = bolt ? 'flee' : 'leave'; H.t = 0; H.fleeFrom = { x: fx, z: fz }; H.flight++;
    H.mid = dest;
    for (const d of H.deer) {
      let x = dest.x + d.off.x, z = dest.z + d.off.z;
      if (!free(x, z)) { x = dest.x; z = dest.z; }
      d.goal = { x, z }; d.goalT = 0; d.giveUp = 0; d.want = bolt ? rr(D0.bolt[0], D0.bolt[1]) : D0.stroll * rr(0.85, 1.1); d.face = null; d.arrived = false;
    }
  }

  function stepDeer(d, dt) {
    if (d.goal) {
      const dx = d.goal.x - d.x, dz = d.goal.z - d.z, dist = Math.hypot(dx, dz);
      d.goalT += dt;
      const gu = d.giveUp || D0.giveUp;
      if ((dist < 0.5 && d.v < 1) || (d.goalT > gu && d.v < 2.6) || d.goalT > gu * 2) { d.goal = null; d.arrived = true; d.want = 0; d.goalT = 0; d.giveUp = 0; }
      else {
        const turn = d.v > 3 ? 2.6 : 3.4;
        const dh = wrapA(Math.atan2(dx, dz) - d.h); d.h = wrapA(d.h + Math.sign(dh) * Math.min(Math.abs(dh), turn * dt));
        const want = Math.min(d.want, Math.max(0.5, dist * (d.want > 3 ? 0.9 : 1.2))) * (Math.abs(dh) > 1.2 ? 0.4 : 1);
        d.v += Math.sign(want - d.v) * Math.min(Math.abs(want - d.v), (want > d.v ? 7 : 9) * dt);
      }
    } else {
      d.v = Math.max(0, d.v - 9 * dt);
      if (d.face != null) { const dh = wrapA(d.face - d.h); d.h = wrapA(d.h + Math.sign(dh) * Math.min(Math.abs(dh), 1.8 * dt)); }
    }
    if (d.v > 0.01) {
      // (where it stands now is not fit (the ship came down by it): any step out is taken, so it can leave)
      const here = free(d.x, d.z), look = Math.max(1.5, d.v * 0.5);
      let moved = false;
      for (const turn of DEER_VEER) {
        const h = d.h + turn;
        if (turn && here && !free(d.x + Math.sin(h) * look, d.z + Math.cos(h) * look)) continue;
        const nx = d.x + Math.sin(h) * d.v * dt, nz = d.z + Math.cos(h) * d.v * dt;
        if (here && !free(nx, nz)) continue;
        d.x = nx; d.z = nz; if (turn) d.h = wrapA(d.h + turn * Math.min(1, dt * 6));
        moved = true;
        break;
      }
      if (!moved) d.v = 0;
    }
  }
  function calmDeer(H, d, dt) {
    if (d.goal) return;
    if ((d.taskT -= dt) > 0) return;
    d.task = pickTask(); d.taskT = rr(D0.task[0], D0.task[1]);
    if (d.task === 'walk') {
      const a = rr(-Math.PI, Math.PI), r = rr(0, D0.spread), x = H.mid.x + Math.sin(a) * r, z = H.mid.z + Math.cos(a) * r;
      if (free(x, z)) { d.goal = { x, z }; d.goalT = 0; d.want = rr(D0.walk[0], D0.walk[1]); d.taskT = rr(2, 5); }
    }
  }
  function stepHerd(H, dt, o) {
    const at = o.at, dist = at ? dxz(at.x, at.z, H.mid.x, H.mid.z) : 1e9;
    const alertR = D0.alert, fleeR = D0.flee;
    let near = dist; if (at) for (const d of H.deer) near = Math.min(near, dxz(at.x, at.z, d.x, d.z));
    // (the ship coming down near them: lower than ship.low over the ground and within ship.near of the herd's middle)
    const shipD = ship && ship.air ? dxz(ship.x, ship.z, H.mid.x, H.mid.z) : Infinity, shipNear = H.ramp ? shipD < Infinity && Math.hypot(shipD, ship.y - land.heightAt(H.mid.x, H.mid.z)) < HERDS.rampBolt : shipD < HERDS.ship.near, shipLook = shipD < HERDS.ship.look;
    H.t += dt;
    switch (H.state) {
      case 'calm':
        if (H.faceT > 0 && (H.faceT -= dt) <= 0) for (const d of H.deer) d.face = null;
        for (const d of H.deer) calmDeer(H, d, dt);
        if ((H.moveT -= dt) <= 0) {   // (now and then the whole herd drifts on a little; chased far, toward home)
          H.moveT = rr(25, 50);
          const hx = wrapD(H.home.x - H.mid.x, P), hz = wrapD(H.home.z - H.mid.z, P), hl = Math.hypot(hx, hz);
          let x, z;
          if (hl > D0.leash) {
            // (a stretch toward home, or a little to one side of it where the straight way is not fit to stand on)
            const st = Math.min(hl, D0.roam), a0 = Math.atan2(hx, hz);
            for (const turn of [0, 0.5, -0.5, 1, -1]) { x = H.mid.x + Math.sin(a0 + turn) * st; z = H.mid.z + Math.cos(a0 + turn) * st; if (free(x, z) && offPad(x, z)) break; }
            H.moveT = rr(8, 14);
          }
          else { const a = rr(-Math.PI, Math.PI), r = rr(4, D0.roam); x = H.mid.x + Math.sin(a) * r; z = H.mid.z + Math.cos(a) * r; }
          // (never toward the player)
          const towardPlayer = at && dxz(x, z, at.x, at.z) < Math.max(dist, alertR + D0.spread);
          if (free(x, z) && offPad(x, z) && !towardPlayer) H.mid = { x, z };
        }
        if (shipNear) run(H, ship.x, ship.z, true, true);
        else if (at && (near < fleeR || (o.speed > D0.gallop && near < alertR))) run(H, at.x, at.z, true);
        else if (at && near < alertR) { H.state = 'alert'; H.t = 0; H.alertFrom = near; }
        else if (shipLook) { H.state = 'alert'; H.t = 0; H.alertFrom = Infinity; }
        break;
      case 'alert':
        {
          // (heads toward her, or toward the ship coming down when it is that and not her)
          const src = at && near < alertR + 8 ? at : shipLook ? ship : at;
          for (const d of H.deer) { d.goal = null; d.task = 'Idle'; if (src) d.face = Math.atan2(wrapD(src.x - d.x, P), wrapD(src.z - d.z, P)); }
        }
        // (looking up at the ship, then she comes near: she is watched from there)
        if (at && near < alertR && H.alertFrom === Infinity) { H.alertFrom = near; H.t = 0; }
        if (shipNear) run(H, ship.x, ship.z, true, true);
        else if (at && (near < fleeR || o.speed > D0.gallop || (H.t > D0.look && near < H.alertFrom - 4))) run(H, at.x, at.z, true);
        else if ((!at || near > alertR + 8) && !shipLook) { H.state = 'calm'; for (const d of H.deer) { d.face = null; d.taskT = rr(1, 4); } }
        break;
      case 'flee': case 'leave':
        if (H.deer.every((d) => !d.goal)) {
          H.state = 'calm'; H.moveT = rr(25, 50);
          for (const d of H.deer) { d.task = 'Idle'; d.taskT = rr(D0.calmAfter[0], D0.calmAfter[1]); if (H.fleeFrom) d.face = Math.atan2(wrapD(H.fleeFrom.x - d.x, P), wrapD(H.fleeFrom.z - d.z, P)); }
          H.faceT = D0.calmAfter[0];
          // (settled where the ship still hangs low over them: off again, further)
          if (shipNear) run(H, ship.x, ship.z, true, true);
        }
        break;
    }
    for (let i = 0; i < H.deer.length; i++) for (let j = i + 1; j < H.deer.length; j++) {
      const p = H.deer[i], q = H.deer[j], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
      if (l < 1.3 && l > 1e-3) {
        const push = (1.3 - l) * 0.5 * Math.min(1, dt * 6), px = p.x - dx / l * push, pz = p.z - dz / l * push, qx = q.x + dx / l * push, qz = q.z + dz / l * push;
        // (never pushed onto what it may not stand on)
        if (free(px, pz)) { p.x = px; p.z = pz; }
        if (free(qx, qz)) { q.x = qx; q.z = qz; }
      }
    }
    for (const d of H.deer) stepDeer(d, dt);
  }

  let frame = 0, lastY = null, dropT = 0;
  // EACH FRAME: which herds are drawn (the nearest, out to the level's reach), which step their clips this frame (near:
  // every frame; past `mid`: every `midEvery`), which cast shadows; and their steps (a hidden herd is left alone unless
  // it is running: it has somewhere to be)
  function step(dt, o = {}) {
    frame++;
    const Q = HERD_QUALITY[o.quality] || HERD_QUALITY.medium, eye = o.eye || o.at;
    ship = null;
    if (o.ship) {
      // (coming down: in the air, low, and really dropping (`ship.drop` m/s or more, held `ship.hold` s after it stops
      // dropping, over a hover's pause); a ship held up over the land, the exploring run's Explorer, is not)
      const up = o.ship.y - land.heightAt(o.ship.x, o.ship.z), vy = lastY != null && dt > 0 ? (lastY - o.ship.y) / dt : 0;
      lastY = o.ship.y;
      dropT = vy >= HERDS.ship.drop ? HERDS.ship.hold : Math.max(0, dropT - dt);
      ship = { x: o.ship.x, y: o.ship.y, z: o.ship.z, low: up < HERDS.ship.low, air: up >= HERDS.ship.air && up < HERDS.ship.low && dropT > 0 };
    } else { lastY = null; dropT = 0; }
    for (const H of herds) H.dist = eye ? dxz(eye.x, eye.z, H.mid.x, H.mid.z) : 0;
    const order = herds.slice().sort((a, b) => a.dist - b.dist);
    order.forEach((H, k) => {
      const turn = herds.indexOf(H);
      H.show = k < Q.herds && H.dist < Q.far;
      H.shadows = H.show && Q.shadows && H.dist < Q.shadowAt;
      // (a herd on the move (running, or a deer going faster than a walk) steps by its distance; a grazing one, whose
      // moves are slow, a step less often: the eye does not see the difference)
      const moving = H.state === 'flee' || H.state === 'leave' || H.deer.some((d) => d.v > 1);
      H.every = moving ? (H.dist < HERDS.near ? 1 : H.dist < D0.mid ? HERDS.nearEvery : D0.midEvery) : (H.dist < HERDS.near ? HERDS.nearEvery : D0.midEvery);
      // (each herd on its own turn: no two middling ones step on the same frame)
      H.animate = H.show && (H.every === 1 || (frame + turn) % H.every === 0);
      // (the ship coming down is felt by every herd, drawn or not: none is ever under it)
      if (!H.show && H.state !== 'flee' && H.state !== 'leave' && !(ship && ship.air && dxz(ship.x, ship.z, H.mid.x, H.mid.z) < HERDS.ship.near)) return;
      stepHerd(H, dt, o);
    });
  }
  return {
    herds, step, run, canStand: (x, z) => free(x, z),
    scare(H, x, z) { if (H) run(H, x, z, true); },
    nearest(at) { let best = null, bd = Infinity; for (const H of herds) { const d = dxz(at.x, at.z, H.mid.x, H.mid.z); if (d < bd) { bd = d; best = H; } } return best; },
    state: () => herds.map((H) => ({ id: H.id, ramp: H.ramp, state: H.state, mid: { x: +H.mid.x.toFixed(1), z: +H.mid.z.toFixed(1) }, home: H.home, dist: Math.round(H.dist), show: H.show, shadows: H.shadows, flight: H.flight,
      deer: H.deer.map((d) => ({ kind: d.kind, x: +d.x.toFixed(2), z: +d.z.toFixed(2), v: +d.v.toFixed(2), task: d.task })) })),
  };
}
