// THE SEA (round twelve). The game's maker, of his four swimmers: "Let's do them all": the Mosasaurus, the Plesiosaurus, the
// giant turtle Archelon and the shark Cretoxyrhina, each a small family, living in the sea round the island.
//   Where: the island's land file has the sea and its depth (land.kind 0, land.sea less land.height, on its 4 m cells). A
// swimmer goes where the water under it is deep enough for its body (`open`), never onto the sand, never into the island.
//   How it moves: like the land's animals, on steps of its own (half a second in a chase, a few seconds cruising), drawn
// smoothly between them; but in the water it has a depth as well as a place, it turns no faster than its body can (`turn`,
// so its path curves and is never a slide), and it swims at its kind's real speeds (species.js `swim`, the sources in real.js
// SWIM). The three reptiles breathe air: each dives for its own time and comes up to breathe (BREATHE); the shark never stops.
//   What it lives on: the engine's own machinery, reused: its body, food at rest, reserves, growing up, old age, its failing
// days, breeding seasons, the room its kind has ("Many means fewer eggs", "Each sex its own half"), "Fewer means less death",
// the story, the run log. The fish are the fisher's fish stock: it already reaches the sea (every sea cell holds fish on the
// rivers' rules, world.js), and the land's fishers fish only at fresh water, so the sea's fish are the swimmers' alone. The
// turtle's jellyfish and the plants and shellfish of the shallow sea floor are the sea's own, on the same rules (a share a day
// regrowing toward what a cell can hold, a little always seeding in).
//   Hunting, "the hunters' choice of the easier meal": a hunter weighs the fish within reach against each swimmer it could
// take, by what each would bring in for the time it costs and its chance of getting it, and takes the better; fish are the
// sure meal, so a fed sea hunts seldom (his "fat and happy" first). The mosasaur may take any swimmer up to half its weight;
// the shark only the young, the hurt and the very old of the others.
//   Kept apart from the land: the sea draws its own random numbers (its own seed from the run's), its animals have their own
// numbers (from 10,000,000) and their own list, its bodies lie on the sea floor, never among the land's carcasses. Nothing on
// land sees a swimmer and no swimmer sees the land, so who lives on land is the same as without the sea, roll for roll (a test
// checks it). The questions for later (a mosasaur taking a duck-bill at the water's edge, the turtle laying on the beach) are
// the game's maker's to answer (SM/QUESTIONS_DINO_SEA.md).
import { SPECIES } from './species.js?v=33';
import { G } from './traits.js?v=33';
import { TPD, TPY, CELL, TICK, DAY_SECS, DAYX, FISH, secs } from './world.js?v=33';
import { Animal, fitGenes, fitMass, failOf, failOn, endTick, formFor, WANDER, GRAZE, REST, FLEE, CHASE, FEED, COURT, FOLLOW, FISHING, BREATHE } from './animals.js?v=33';
import { founder, inherit } from './genetics.js?v=33';
import * as C from './costs.js?v=33';
import { makeRng } from './rng.js?v=33';
import { OLD, HUNGER, CAUGHT, REMOVED, inSeason, struckFromSea } from './behaviour.js?v=33';
import { tell, EV } from './story.js?v=33';
import { bandOf } from './runlog.js?v=33';
import { realLen } from './real.js?v=33';
import { SIZES } from '../dino-models/sizes.js?v=1';

// (food in a kg, as the land's: fish 2.5 times a kg of low plants, and the share of animal food a gut turns into food; the
// sea's own two: a kg of jellyfish is mostly water, the sea floor's plants and shellfish like a shrub's leaves)
const Q_FISH = 2.5, ANIMAL_FOOD = 0.8, Q_JELLY = 0.35, Q_WEED = 0.9;
// (the most a 20 m cell holds, kg, and the share it regrows a day: the jellyfish drift everywhere over water deeper than
// JELLY_DEEP; the floor's food grows where the floor is shallower than WEED_DEEP, the shallower the more, as light reaches it)
const JELLY_CAP = 25, JELLY_GROW = 0.3, JELLY_DEEP = 4, WEED_CAP = 60, WEED_GROW = 0.15, WEED_DEEP = 22;
const EASY = 0.3;            // (as the land's: going harder than this share of the way from cruising to flat out uses breath)
const ROAM = 700;            // m: a swimmer roams within this of its kind's middle, so a family keeps within reach of itself
const MATE_HEAR = 1500;      // m: a ready female is heard by the males of her kind this far off (sound carries in water)
const EDGE = 15;             // m: the map's edge, never swum past
export const SEA_ID0 = 10000000;   // (the sea's animals' own numbers start here, so the land's are as without the sea)
export const WHY_BREATHE = 87, WHY_LAY_EDGE = 88;   // (behaviour.js WHY, round twelve)
// (round thirteen, behaviour.js WHY: the turtle on the beach, her hatchlings' run, the fisher wading, a land animal bitten from the sea, a
// sea hunter going for an animal in the shallows)
export const WHY_UP_BEACH = 89, WHY_DIG = 90, WHY_LAY = 91, WHY_COVER = 92, WHY_DOWN_BEACH = 93, WHY_RUN_SEA = 94, WHY_WADE = 95, WHY_SEA_BIT = 96, WHY_LUNGE = 97;
// (where a turtle is in her time ashore, `a.shore`: 0 in the sea; then up the beach, digging, laying, covering, back down; 6 a hatchling's run)
export const SHORE_UP = 1, SHORE_DIG = 2, SHORE_LAY = 3, SHORE_COVER = 4, SHORE_DOWN = 5, SHORE_RUN = 6;
export const SHORE_WHY = [0, WHY_UP_BEACH, WHY_DIG, WHY_LAY, WHY_COVER, WHY_DOWN_BEACH, WHY_RUN_SEA];
// (round thirteen, the time ashore. Worked out from sea turtles today, shortened to fit the game's 30-minute day: a leatherback crawls
// 10 to 20 m a minute between rests and spends one to two hours ashore (digging the body pit and the egg chamber, laying, covering);
// here she crawls at 0.2 m/s and digs, lays and covers in about five and a half minutes. Hatchlings run at 0.1 m/s. A nest is dug on the
// sand NEST_NEAR to NEST_FAR metres up from the water's edge, as sea turtles lay above the reach of the waves)
const CRAWL = 0.2, HATCH_RUN = 0.1, DIG_S = 150, LAY_S = 60, COVER_S = 120, NEST_NEAR = 8, NEST_FAR = 24;
const FISH_LOW = 6;   // (behaviour.js: a water fished down to this many kg is left for better)

// ---------------------------------------------------------------- the sea, and the families it starts with ----
export function makeSea(sim, land) {
  const w = sim.world; if (!land || !w.island) return null;
  const fn = land.n, fc = land.cell, K = land.kind, HT = land.height, lvl = land.sea, W = w.W, H = w.H, N = W * H;
  // (the water's depth on the land file's cells, 0 where it is not sea)
  const deep = new Float32Array(fn * fn); for (let f = 0; f < fn * fn; f++) if (K[f] === 0) deep[f] = Math.max(0, lvl - HT[f]);
  const floorAt = (x, y) => { const i = Math.floor(x / fc), j = Math.floor(y / fc); return i < 0 || j < 0 || i >= fn || j >= fn ? 0 : deep[j * fn + i]; };
  // (each 20 m cell's mean depth (0 for a cell that is not the engine's sea), and its sea floor's and its water's food)
  const d20 = new Float32Array(N), weedCap = new Float32Array(N), weed = new Float32Array(N), jellyCap = new Float32Array(N), jelly = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x; if (w.nod[c] !== 1) continue;
    let s = 0, n = 0; for (let j = Math.floor(y * CELL / fc); j < Math.min(fn, Math.ceil((y + 1) * CELL / fc)); j++) for (let i = Math.floor(x * CELL / fc); i < Math.min(fn, Math.ceil((x + 1) * CELL / fc)); i++) { s += deep[j * fn + i]; n++; }
    const d = n ? s / n : 0; d20[c] = d;
    if (d > 0.5 && d < WEED_DEEP) { weedCap[c] = WEED_CAP * (1 - d / WEED_DEEP); weed[c] = weedCap[c] * 0.7; }
    if (d > JELLY_DEEP) { jellyCap[c] = JELLY_CAP; jelly[c] = jellyCap[c] * 0.7; }
  }
  // (the sea's edge by the beaches: shallow sea cells beside sand, where a turtle lays (question 2: as now, at the water's edge))
  const beach = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const c = y * W + x; if (d20[c] < 1 || d20[c] > 6) continue;
    const cx = (x + 0.5) * CELL, cy = (y + 0.5) * CELL; let sand = false;
    for (let a = 0; a < 8 && !sand; a++) { const i = Math.floor((cx + Math.cos(a * 0.785) * 22) / fc), j = Math.floor((cy + Math.sin(a * 0.785) * 22) / fc); if (i >= 0 && j >= 0 && i < fn && j < fn && K[j * fn + i] === 1) sand = true; }
    if (sand) beach.push(c); }
  const S = { animals: [], carcasses: [], nests: [], rng: makeRng(Math.imul(sim.seed | 0, 2246822519) + 99991), nextId: SEA_ID0, due: 0,
    W, H, N, d20, weedCap, weed, jellyCap, jelly, beach, floorAt, fc, fn, mid: new Map(), n: new Int32Array(SPECIES.length), few: new Float32Array(SPECIES.length),
    room: new Float32Array(SPECIES.length).fill(1e9), fewSex: new Float32Array(SPECIES.length * 2), noAir: 0, beached: 0, kinds: [],
    // (round thirteen: the land file's own cells, for the beach and the shallows; the swimmers on the sand now; the fisher's wading spots and
    // the turtle's distance from the water, both worked out when first asked for; the sea's 20 m squares near the shore a flyer skims)
    K, HT, lvl, slope: land.slope, ashore: [], spots: null, fromSea: null, skim: new Uint8Array(N) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = y * W + x; if (w.nod[c] !== 1) continue;
    let near = false; for (let dy = -3; dy <= 3 && !near; dy++) for (let dx = -3; dx <= 3 && !near; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && w.nod[yy * W + xx] === 0) near = true; }
    if (near) S.skim[c] = 1; }
  // (what the land asks of the sea: a swimmer on the sand killed there is a body on the land; the fisher's spots)
  S.dieAshore = (a, cause) => seaDie(sim, S, a, cause);
  S.bestSpot = (a, rc) => bestSpot(sim, S, a, rc); S.wadeOf = wadeOf;
  for (let k = 0; k < SPECIES.length; k++) if (SPECIES[k].sea) S.kinds.push(k);
  // (each kind on, one family: a grown female and male in their prime and the rest of any age, in water of their own depth)
  for (const k of S.kinds) {
    const sp = SPECIES[k], set = sim.S.species[sp.id]; if (!set || !set.on) continue;
    const lin = sim.addLine(k, -1), base = sim.lines[lin].base;
    const n = set.n > 0 ? Math.round(set.n) : C.familyOf(C.adultMass(base, sim.T), sim.T);
    addFamily(sim, S, k, lin, base, n);
  }
  seaDay(sim, S);
  return S;
}
// (a family of `n` of kind k about a spot of open water of its depth; `at` a place to put it, else one picked at random)
export function addFamily(sim, S, k, lin, base, n, at = null) {
  const r = S.rng, sp = SPECIES[k], made = [], w = sim.world, [z0, z1] = sp.swim.band;
  let cx = 0, cy = 0;
  if (at) { cx = at[0]; cy = at[1]; }
  else for (let t = 0; t < 4000; t++) { const c = r.int(S.N), d = S.d20[c]; if (d < z1 * 0.8 || d > 90) continue; cx = (c % S.W + 0.5) * CELL; cy = (((c / S.W) | 0) + 0.5) * CELL; if (cx > 200 && cy > 200 && cx < w.width - 200 && cy < w.height - 200) break; }
  for (let i = 0; i < n; i++) {
    const pair = !at && i < 2 && n >= 2, grow = pair || r.next() < 0.55 ? 1 : 0.05 + 0.95 * r.next();
    let x = cx, y = cy; for (let t = 0; t < 30; t++) { const nx = cx + r.gauss() * 60, ny = cy + r.gauss() * 60; if (S.floorAt(nx, ny) > 8) { x = nx; y = ny; break; } }
    const a = makeSwimmer(sim, S, k, lin, founder(base, r, sim.S.genetics.spread), x, y, z0 + r.next() * Math.min(z1 - z0, S.floorAt(x, y) * 0.5), grow);
    if (pair) a.sex = i === 0 ? 1 : 0; else if (!at && n >= 2) a.sex = i % 2 === 0 ? 1 : 0;
    if (a.grow >= 1) a.born = sim.tick - Math.round(a.growSteps + r.next() * ((pair ? 0.6 : 0.95) * a.lifeSteps - a.growSteps));
    S.animals.push(a); made.push(a);
  }
  sim.lines[lin].n += made.length;
  S.due = Math.min(S.due, sim.tick + 1);
  return made;
}
function makeSwimmer(sim, S, k, lin, genes, x, y, z, grow) {
  const a = new Animal(), r = S.rng, sp = SPECIES[k];
  a.id = S.nextId++; a.k = k; a.lin = lin; a.g = genes; a.sex = r.next() < 0.5 ? 0 : 1; a.sea = true;
  a.x = a.x0 = x; a.y = a.y0 = y; a.z = a.z0 = z; a.vz = 0; a.tz = z; a.h = r.next() * 6.283; a.homeX = x; a.homeY = y; a.cell = sim.world.cellAt(x, y);
  a.grow = grow; a.energy = 1e9; a.form = formFor(sp, a.id); a.air = 1; a.atAir = 0; a.biteAt = -1e9; a.fear = null; a.gone = 0;
  fitSwimmer(sim, a, true);
  a.born = sim.tick - Math.round(grow * a.growSteps); a.drankAt = sim.tick;
  a.energy = a.eMax * (grow > 0 ? 0.7 : 1); a.thinkAt = sim.tick + r.int(secs(6));
  a.last = sim.tick; a.next = sim.tick + 1 + r.int(8); a.dayAt = sim.tick + 1 + r.int(TPD); a.lifeAt = sim.tick + 1 + r.int(Math.max(1, Math.round(TPY / 20)));
  a.lastBred = sim.tick - Math.round(r.next() * TPY);
  return a;
}
// HOW IT IS BUILT: the engine's body for its genes and weight (fitGenes, fitMass), then the water's own: its newborn's weight,
// its real speeds (a young one slower, by the square root of its share of the grown length), how fast it turns, its body's depth
// and the least water it can swim in, its time between breaths
export function fitSwimmer(sim, a, genes = false) {
  const sp = SPECIES[a.k], sw = sp.swim, T = sim.T;
  if (genes) { fitGenes(sim, a); a.hatch = sw.born; }
  fitMass(sim, a);
  const L0 = realLen(sp.real), f = Math.sqrt(Math.max(0.05, Math.min(1, a.len / L0)));
  a.failing = failOf(sim, a);
  const age = (sim.tick - a.born) / a.lifeSteps, old = 1 - T.oldAge * (age > 0.75 ? Math.min(1, (age - 0.75) / 0.25) : 0), fail = 1 - T.oldFailBy * a.failing;
  a.walk = sw.cruise * (0.45 + 0.55 * f) * Math.max(0.5, old); a.vtop = Math.max(a.walk * 1.4, sw.burst * f * old * fail);
  a.turnR = sw.turn * Math.PI / 180 * (1.6 - 0.6 * f);
  a.bodyD = (SIZES[sp.real] ? SIZES[sp.real].depth : 0.1 * L0) * a.len / L0;
  a.need = Math.max(0.8, a.bodyD * 1.8);
  a.diveS = sw.dive * (0.5 + 0.5 * f);
  // (round thirteen: on the sand it crawls, a grown turtle at CRAWL, a hatchling at its run)
  if (a.shore > 0) { a.walk = a.shore === SHORE_RUN ? HATCH_RUN : CRAWL * (0.5 + 0.5 * f); a.vtop = a.walk * 1.3; }
}
// (how fast it can rise or sink, m/s: a slant of its cruising pace)
const upRate = (a) => 0.35 * Math.max(a.walk, 0.5) + 0.25;
// (the depth it breathes at: its back just under the surface, its nostrils out)
const airZ = (a) => Math.max(0.25, a.bodyD * 0.5);
const open = (S, a, x, y, w) => x > EDGE && y > EDGE && x < w.width - EDGE && y < w.height - EDGE && S.floorAt(x, y) >= a.need;
// (is the straight way from here to there open water for this body, looked at every few metres)
function lineOpen(S, a, w, x1, y1) { const d = Math.hypot(x1 - a.x, y1 - a.y), n = Math.ceil(d / 6); for (let i = 1; i <= n; i++) { const t = i / n; if (!open(S, a, a.x + (x1 - a.x) * t, a.y + (y1 - a.y) * t, w)) return false; } return true; }

// ---------------------------------------------------------------- each tick ----
const growEvery = () => TPD / 5;
export function stepSea(sim) {
  const S = sim.sea; if (!S) return;
  const tick = sim.tick, A = S.animals;
  if (tick % growEvery() === 0) growSea(S, growEvery() / TPD, sim.S.world.growth || 1);
  if (S.due <= tick) for (let i = 0; i < A.length; i++) { const a = A[i]; if (a.alive && a.next <= tick) stepOne(sim, S, a); }
  if (tick % Math.round(TPD / 10) === 0) { rotSea(sim, S); hatchSea(sim, S); }
  if (tick % TPD === 0) seaDay(sim, S);
  let k = 0, nd = 1e15; const AS = S.ashore; AS.length = 0;
  for (let i = 0; i < A.length; i++) { const a = A[i]; if (a.alive) { A[k++] = a; if (a.next < nd) nd = a.next; if (a.shore > 0) AS.push(a); } } A.length = k;
  S.due = nd;
}
// (the sea's own food regrows: a share a day of what is missing, fastest half full, a little always seeding in)
function growSea(S, dt, growth) {
  const grow = (amt, cap, g) => { for (let c = 0; c < S.N; c++) { const K = cap[c]; if (K <= 0) continue; const v = amt[c], nv = v + g * growth * dt * v * (1 - v / K) + 0.012 * K * dt; amt[c] = nv > K ? K : nv; } };
  grow(S.jelly, S.jellyCap, JELLY_GROW); grow(S.weed, S.weedCap, WEED_GROW);
}
// (once a day: each kind's numbers, how few against its family, the room it has, and its middle, which it roams about)
function seaDay(sim, S) {
  const T = sim.T, n = S.n.fill(0), F = new Int32Array(SPECIES.length), M = new Int32Array(SPECIES.length), mid = new Map(), tk = sim.tick;
  for (const a of S.animals) { if (!a.alive) continue; n[a.k]++; const old = T.crowdOld > 0 && a.grow >= 1 && tk - a.born > 0.75 * a.lifeSteps; if (!old) { if (a.sex) F[a.k]++; else M[a.k]++; }
    if (a.grow >= 1) { let m = mid.get(a.k); if (!m) mid.set(a.k, m = [0, 0, 0]); m[0] += a.x; m[1] += a.y; m[2]++; } }
  const nF = new Int32Array(SPECIES.length), nM = new Int32Array(SPECIES.length);
  for (const a of S.animals) if (a.alive) { if (a.sex) nF[a.k]++; else nM[a.k]++; }
  for (const q of S.nests) if (q.alive) for (let i = 0; i < q.n; i++) { if (q.sexes[i]) F[q.k]++; else M[q.k]++; }
  for (const k of S.kinds) {
    const u = usualOf(sim, k), most = u * (1 + 1 / Math.max(0.01, T.handCrowd));
    S.few[k] = Math.max(0, 1 - n[k] / u);
    // ("Fewer of one sex, less death", as on land: the last of a sex counts as all but gone)
    S.fewSex[k * 2] = Math.max(0, 1 - (nM[k] - 1) / (u / 2)); S.fewSex[k * 2 + 1] = Math.max(0, 1 - (nF[k] - 1) / (u / 2));
    S.room[k] = !(T.handCrowd > 0) ? 1e9 : T.crowdSex > 0 ? Math.max(0, Math.floor(most / 2 - F[k])) + Math.max(0, Math.floor(most / 2 - M[k])) : Math.max(0, Math.floor(most - F[k] - M[k]));
    S.roomF = S.roomF || new Float32Array(SPECIES.length); S.roomM = S.roomM || new Float32Array(SPECIES.length);
    S.roomF[k] = Math.max(0, Math.floor(most / 2 - F[k])); S.roomM[k] = Math.max(0, Math.floor(most / 2 - M[k]));
    const m = mid.get(k); if (m) S.mid.set(k, [m[0] / m[2], m[1] / m[2]]);
  }
}
const usualOf = (sim, k) => { const sp = SPECIES[k], set = sim.S.species[sp.id]; return set && set.n > 0 ? set.n : C.familyOf(C.adultMass(sim.lines.find((l) => l.k === k) ? sim.lines.find((l) => l.k === k).base : sp.g, sim.T), sim.T); };

// ---------------------------------------------------------------- one swimmer's step ----
function stepOne(sim, S, a) {
  const tick = sim.tick, el = (tick - a.last) * TICK;
  if (el > 0) { live(sim, S, a, el); if (!a.alive) return; if (a.grow < 1) growOn(sim, a, el); }
  // (round thirteen: a turtle on the beach, or a hatchling running down it, is on the sand: it does only that)
  if (a.shore > 0) { shoreStep(sim, S, a); if (a.alive && tick >= a.dayAt) { a.dayAt += TPD; daily(sim, S, a); } return; }
  if (tick >= a.thinkAt) think(sim, S, a);
  if (!a.alive) return;
  const L = stepLen(sim, S, a), next = (Math.floor(tick / L) + 1) * L, dt = (next - tick) * TICK;
  a.x0 = a.x; a.y0 = a.y; a.z0 = a.z; a.last = tick; a.next = next;
  act(sim, S, a, dt);
  if (!a.alive) return;
  a.vx = (a.x - a.x0) / dt; a.vy = (a.y - a.y0) / dt; a.vz = (a.z - a.z0) / dt; a.v = Math.hypot(a.vx, a.vy);
  a.cell = sim.world.cellAt(a.x, a.y);
  if (S.floorAt(a.x, a.y) < a.need * 0.5) S.beached++;   // (a loud alarm: a body on ground too shallow for it; the tests ask for none)
  if (a.gravid > 0 && tick >= a.gravid && a.grow >= 1) young(sim, S, a);
  if (tick >= a.dayAt) { a.dayAt += TPD; daily(sim, S, a); if (!a.alive) return; }
  if (tick >= a.lifeAt) { a.lifeAt += Math.round(TPY / 20);
    if (failOn(sim.T) && a.grow >= 1) { const f = failOf(sim, a); if (f >= 1 && !(sim.T.oldNever > 0)) { seaDie(sim, S, a, OLD); return; } if (f > 0) fitSwimmer(sim, a); } }
}
// (half a second in a chase, fleeing, coming up for air or at the surface; two seconds near another kind's swimmer that could
// matter to it; else four seconds cruising, eight resting)
function stepLen(sim, S, a) {
  const s = a.state;
  if (s === CHASE || s === FLEE || s === BREATHE) return 1;
  if (a.sea && a.diveS > 0 && a.air < 0.35) return 2;
  let L = s === REST ? 16 : 8;
  for (const b of S.animals) { if (b === a || b.k === a.k || !b.alive) continue; const d = Math.abs(b.x - a.x) + Math.abs(b.y - a.y); if (d < 150) { L = Math.min(L, 2); break; } if (d < 400) L = Math.min(L, 4); }
  if (s === FOLLOW || s === COURT) L = Math.min(L, 4);
  return L;
}
// ---- its body over the seconds since its last step: food burned, breath for a dash, tiredness, air ----
function live(sim, S, a, dt) {
  const T = sim.T;
  let burn = a.restSec;
  if (a.v > 0.01) {
    const e = a.v <= a.walk ? 0 : (a.v - a.walk) / Math.max(0.01, a.vtop - a.walk);
    burn += a.moveK * a.v * (1 + T.sprintExtra * e * e); a.odo += a.v * dt;
    if (e > EASY) { const x = (e - EASY) / (1 - EASY); a.wind -= x * x / a.windSecs * dt; if (a.wind < 0) a.wind = 0; } else if (a.wind < 1) a.wind += 0.0125 * dt;
  } else if (a.wind < 1) a.wind += 0.031 * dt;
  if (a.wind > 1) a.wind = 1;
  const meat = (a.eats & 64) !== 0;
  if (a.state === REST) { a.tired -= (meat ? sim.restDown : sim.restDownP) * dt; if (a.tired < 0) a.tired = 0; } else { a.tired += (meat ? sim.tireUp : sim.tireUpP) * dt; if (a.tired > 1.3) a.tired = 1.3; }
  // (its breath: at the surface it fills in a few breaths; under water it lasts its dive)
  if (a.diveS > 0) { if (a.z <= airZ(a) + 0.4) { a.air += dt / 6; if (a.air > 1) a.air = 1; } else { a.air -= dt / a.diveS; if (a.air < 0) { a.air = 0; S.noAir++; } } }
  a.energy -= burn * dt;
  if (a.energy <= 0) { a.energy = 0; a.health -= sim.starveSec * dt; if (a.health <= 0) { seaDie(sim, S, a, HUNGER); return; } }
  if (a.bleed > 0) { a.health -= a.bleed * dt / DAY_SECS; if (a.health <= 0) seaDie(sim, S, a, 7); }
}
function growOn(sim, a, el) {
  const T = sim.T, e = a.energy / a.eMax, fed = e < 0.45 ? 0 : e > 0.7 ? 1 : (e - 0.45) / 0.25; if (fed <= 0) return;
  const g0 = a.grow, g1 = Math.min(1, g0 + el / (a.growSteps * TICK) * fed);
  a.energy -= (C.massAt(a.hatch, a.adult, g1) - C.massAt(a.hatch, a.adult, g0)) * T.growFood; if (a.energy < 0) a.energy = 0;
  a.grow = g1; a.growK += g1 - g0;
  if (a.growK >= 0.01 || g1 >= 1) { a.growK = 0; const share = a.energy / a.eMax; fitSwimmer(sim, a); a.energy = share * a.eMax; }
  if (g1 >= 1) { if (a.momRef !== null) { a.momRef.dependents--; a.momRef = null; } sim.tally[a.k].grewUp++; if (a.mother) { a.mother.raised++; if (a.mother.life) a.mother.life[1]++; a.mother = null; } }
}
function daily(sim, S, a) {
  const T = sim.T, Y = sim.tally[a.k];
  Y.days++; Y.need += a.restSec * DAY_SECS; if (a.grow < 1) Y.yNeed[bandOf(a.grow)] += a.restSec * DAY_SECS; Y.moved += a.odo; a.odo = 0; if (a.energy / a.eMax < 0.3) Y.hungryDays++;
  if (a.grow >= 1 && failOn(T) && !(T.oldNever > 0) && sim.tick - a.born >= endTick(sim, a)) { seaDie(sim, S, a, OLD); return; }
  if (a.health < 1 && a.energy / a.eMax > 0.2) { a.health += a.healDay; if (a.health > 1) a.health = 1; }
  if (a.bleed > 0) { a.bleed *= 0.5; if (a.bleed < 0.02) a.bleed = 0; }
  fitSwimmer(sim, a);
}

// ---------------------------------------------------------------- choosing what to do ----
function think(sim, S, a) {
  const T = sim.T, tick = sim.tick, sp = SPECIES[a.k], sw = sp.swim, e = a.energy / a.eMax, w = sim.world, r = S.rng;
  a.thinkAt = tick + secs(3 + 4 * r.next());
  // (air first: it goes up while it still has the air to get there, the deeper the sooner)
  if (a.diveS > 0) {
    const need = (a.z / upRate(a) + 30) / a.diveS;
    if (a.state === BREATHE ? a.air < 0.999 : a.air < need) { if (a.state !== BREATHE) { a.state = BREATHE; a.why = WHY_BREATHE; a.target = null; ahead(S, a, w, 40); } a.tz = airZ(a); a.thinkAt = tick + secs(1); return; }
  }
  // (danger: a hunter after it, or one that could take it very near)
  const th = threat(S, a);
  if (th) { a.state = FLEE; a.fear = th; a.why = 6; a.target = null; a.thinkAt = tick + secs(1); return; }
  a.fear = null;
  // (young: with its mother while she cares for it)
  const m = a.momRef; if (m !== null && !m.alive) { a.momRef = null; }
  if (a.momRef !== null && Math.hypot(m.x - a.x, m.y - a.y) > 3 * m.len + 6) { a.state = FOLLOW; a.why = 14; a.target = m; return; }
  // (eating a kill or a body still: on until full)
  if (a.state === FEED && a.food && a.food.meat > 1 && e < 0.985) return;
  // (hungry: the easier meal)
  const hungry = e < 0.7 || ((a.state === FISHING || a.state === GRAZE || a.state === CHASE) && e < 0.97);
  if (hungry && meal(sim, S, a)) return;
  // (ready to breed: a female in season goes to the nearest male; a fed male in season to the nearest ready female)
  const adult = a.grow >= 1, ready = a.sex === 1 && adult && a.gravid === 0 && !a.laying && tick - a.lastBred > T.breedGap * TPY && e > T.breedReserve && inSeason(sim) && !(T.fullNoMate > 0 && S.room[a.k] < 1);
  if (ready || (a.sex === 0 && adult && e > T.breedReserve && inSeason(sim))) {
    let best = null, bd = MATE_HEAR;
    for (const b of S.animals) { if (b.k !== a.k || b.sex === a.sex || b.grow < 1 || !b.alive) continue; if (a.sex === 0 && !b.ready) continue; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < bd) { bd = d; best = b; } }
    a.ready = ready;
    if (best) { a.state = COURT; a.target = best; a.why = 13; return; }
  } else a.ready = false;
  // (a turtle carrying eggs: to the sea's edge by a beach, to lay them there)
  if (a.laying) { if (!a.layAt) a.layAt = T.turtleNest > 0 ? nestSite(sim, S, a) || nearBeach(S, a) : nearBeach(S, a); if (a.layAt) { a.state = WANDER; a.why = WHY_LAY_EDGE; a.tx = a.layAt[0]; a.ty = a.layAt[1]; a.tz = airZ(a) + 0.5; return; } }
  // (tired: rest; a reptile at the surface, the shark swimming slowly on)
  if (a.tired > 0.75 || (a.state === REST && a.tired > 0.05)) { if (a.state !== REST) { a.state = REST; a.why = 3; roamTo(sim, S, a, 80); } a.tz = a.diveS > 0 ? airZ(a) + 0.4 : a.tz; return; }
  // (else it cruises about its kind's water)
  if (a.state !== WANDER || Math.hypot(a.tx - a.x, a.ty - a.y) < 6 + a.len) { a.state = WANDER; a.why = 0; roamTo(sim, S, a, 120 + 300 * r.next()); }
}
// (a hunter after it, or a hunter that could take it within a few body lengths)
function threat(S, a) {
  let best = null, bd = 1e9;
  for (const h of S.animals) {
    if (h === a || h.k === a.k || !h.alive || (h.eats & 64) === 0) continue;
    const d = Math.hypot(h.x - a.x, h.y - a.y); if (d > 120) continue;
    const after = h.state === CHASE && h.target === a, could = canTake(h, a);
    if ((after || (could && d < 20 + 2 * h.len)) && d < bd) { bd = d; best = h; }
  }
  return best;
}
// (whom a hunter may take: the mosasaur any swimmer of another kind up to half its weight; the shark only the young, the hurt
// and the very old of the others, up to half its weight; the others none. A grown swimmer in a shell (armour gene SHELL or
// more: the giant turtle) is too hard for either while it is whole: only its young, or a hurt or very old one)
const SHELL = 0.8;
const weak = (b) => b.grow < 1 || b.health < 0.6 || b.failing > 0;
export function canTake(h, b) {
  const tk = SPECIES[h.k].swim.takes; if (tk === 'none' || b.k === h.k || !b.alive || b.m > h.m * 0.5 || b.dry) return false;
  if (tk === 'weak' || (b.g && b.g[G.armour] >= SHELL)) return weak(b);
  return true;
}
// THE EASIER MEAL: what each food near it would bring in a second, all told (getting there, catching it, eating it), and its chance
function meal(sim, S, a) {
  const w = sim.world, sp = SPECIES[a.k], T = sim.T, need = a.eMax - a.energy, tick = sim.tick;
  let best = 0, pick = null;
  // (fish: the best sea cell near it, as the fisher picks its pool)
  if (a.eff[4] > 0.3) { const c = bestCell(S, a, w, w.amt[FISH], (c) => w.nod[c] === 1, 12);
    if (c >= 0) { const amt = w.amt[FISH][c], kgS = a.bite / 60 * DAYX * 1.5 * amt / (amt + 20), kcal = Q_FISH * C.PLANT_KCAL * a.eff[4] * ANIMAL_FOOD, d = dist20(a, c, S);
      const t = d / a.walk + need / Math.max(1e-6, kgS * kcal), v = need / t; if (v > best) { best = v; pick = ['fish', c]; } } }
  // (the turtle's: jellyfish in the water, the shallow floor's plants and shellfish)
  const se = sp.seaEats; if (se) for (const [what, amt, q] of [['jelly', S.jelly, Q_JELLY * ANIMAL_FOOD], ['weed', S.weed, Q_WEED * a.digest]]) {
    const ef = se[what] || 0; if (!ef) continue; const c = bestCell(S, a, w, amt, (c) => amt[c] > 0, 10); if (c < 0) continue;
    const kgS = a.bite / 60 * DAYX * amt[c] / (amt[c] + 10), kcal = q * C.PLANT_KCAL * ef, d = dist20(a, c, S), t = d / a.walk + need / Math.max(1e-6, kgS * kcal), v = need / t;
    if (v > best) { best = v; pick = [what, c]; } }
  // (a body on the sea floor, for a meat eater that eats them)
  if (a.eff[5] > 0.2 || a.eff[6] > 0.2) for (const c of S.carcasses) { if (c.meat < 5) continue; const d = Math.hypot(c.x - a.x, c.y - a.y); if (d > 400) continue;
    const kgS = a.meatBite / 60 * DAYX, kcal = T.meatValue * C.PLANT_KCAL * Math.max(a.eff[5], a.eff[6]) * ANIMAL_FOOD, got = Math.min(need, c.meat * kcal), t = d / a.walk + got / (kgS * kcal), v = got / t;
    if (v > best) { best = v; pick = ['body', c]; } }
  // (prey it could take, weighed by its chance: how much faster it is, and how much stronger)
  if ((a.eats & 64) !== 0 && a.eff[6] > 0.2 && SPECIES[a.k].swim.takes !== 'none') for (const b of S.animals) {
    if (!canTake(a, b)) continue; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d > 250) continue;
    const gap = (a.vtop - b.vtop) / a.vtop; if (gap <= 0.1) continue;
    const p = Math.min(1, gap * 1.5) * a.strike / (a.strike + b.tough * 0.5) * (b.health < 1 ? 1.2 : 1), kgS = a.meatBite / 60 * DAYX, kcal = T.meatValue * C.PLANT_KCAL * a.eff[6] * ANIMAL_FOOD;
    const got = Math.min(need, b.m * T.meatShare * kcal), t = d / a.vtop + 15 + got / (kgS * kcal), v = p * got / t;
    // ("fat and happy": the sure meal of fish is worth half as much again as a chancy hunt)
    if (v > best * 1.5) { best = v / 1.5; pick = ['prey', b]; } }
  // (round thirteen, the game's maker: "The mosasaur may take a land animal standing or swimming in the sea, if it is no more than half
  // its weight; the shark only a young or weak one": weighed as a swimmer is, by its chance and its meal)
  if (T.seaHunt > 0 && (a.eats & 64) !== 0 && a.eff[6] > 0.2 && SPECIES[a.k].swim.takes !== 'none') for (const b of sim.animals) {
    if (!canTakeLand(S, a, b)) continue; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d > 250) continue;
    // (in the water it can only wade, no faster than it walks (behaviour.js steer))
    const gap = (a.vtop - Math.min(b.vtop, b.walk) * b.slow) / a.vtop; if (gap <= 0.1) continue;
    const p = Math.min(1, gap * 1.5) * a.strike / (a.strike + b.tough * 0.5) * (b.health < 1 ? 1.2 : 1), kgS = a.meatBite / 60 * DAYX, kcal = T.meatValue * C.PLANT_KCAL * a.eff[6] * ANIMAL_FOOD;
    const got = Math.min(need, b.m * T.meatShare * kcal), t = d / a.vtop + 15 + got / (kgS * kcal), v = p * got / t;
    if (v > best * 1.5) { best = v / 1.5; pick = ['prey', b]; } }
  if (!pick) return false;
  const [what, x] = pick;
  if (what === 'prey') { if (a.state !== CHASE || a.target !== x) { a.state = CHASE; a.target = x; a.why = x.sea ? 10 : WHY_LUNGE; a.huntT = tick; sim.tally[a.k].hunts++; sim.lines[a.lin].hunts++; } return true; }
  if (what === 'body') { a.state = FEED; a.food = x; a.why = 12; return true; }
  const c = x, cx = (c % S.W + 0.5) * CELL, cy = (((c / S.W) | 0) + 0.5) * CELL;
  if (a.fishC !== c || (a.state !== FISHING && a.state !== GRAZE)) { a.tx = cx + (S.rng.next() - 0.5) * 14; a.ty = cy + (S.rng.next() - 0.5) * 14; }
  a.fishC = c; a.what = what; a.state = what === 'fish' ? FISHING : GRAZE; a.why = 1;
  const band = SPECIES[a.k].swim.band, fl = S.floorAt(a.tx, a.ty);
  a.tz = what === 'weed' ? fl - a.bodyD * 0.6 : what === 'jelly' ? Math.min(band[0] + 2, fl * 0.5) : band[0] + (band[1] - band[0]) * 0.5 * S.rng.next();
  return true;
}
const dist20 = (a, c, S) => Math.hypot((c % S.W + 0.5) * CELL - a.x, (((c / S.W) | 0) + 0.5) * CELL - a.y);
// (the cell within `rc` cells with the most of a food, the nearer the better, deep enough for it and straight there)
// (round twenty-seven: how much a cell so many over and down counts less for how far it is, worked out once: 0 beyond `rc`)
const FARS = new Map();
function farOf(rc) { let F = FARS.get(rc); if (F) return F; const n = 2 * rc + 1; F = new Float64Array(n * n);
  for (let dy = -rc; dy <= rc; dy++) for (let dx = -rc; dx <= rc; dx++) { const d = Math.hypot(dx, dy); if (d <= rc) F[(dy + rc) * n + dx + rc] = 1 + 0.3 * d; }
  FARS.set(rc, F); return F; }
function bestCell(S, a, w, amt, ok, rc) {
  const F = farOf(rc), fn = 2 * rc + 1;
  const W = S.W, cx = (a.x / CELL) | 0, cy = (a.y / CELL) | 0; let best = -1, bv = 0;
  for (let dy = -rc; dy <= rc; dy++) { const y = cy + dy; if (y < 1 || y >= S.H - 1) continue;
    for (let dx = -rc; dx <= rc; dx++) { const x = cx + dx; if (x < 1 || x >= W - 1) continue; const c = y * W + x, f = F[(dy + rc) * fn + dx + rc]; if (f === 0) continue;
      const v = amt[c] / f; if (v > bv && ok(c) && !(S.d20[c] < a.need + 0.5)) { bv = v; best = c; } } }
  if (best >= 0 && !lineOpen(S, a, w, (best % W + 0.5) * CELL, (((best / W) | 0) + 0.5) * CELL)) return -1;
  return best;
}
// (a point to cruise to: within ROAM of its kind's middle, open water straight there, at a depth of its band the floor allows)
function roamTo(sim, S, a, far) {
  const w = sim.world, r = S.rng, mid = S.mid.get(a.k) || [a.x, a.y], band = SPECIES[a.k].swim.band;
  for (let t = 0; t < 16; t++) {
    const ang = a.h + (r.next() - 0.5) * (t < 8 ? 2.2 : 6.283), d = far * (0.5 + r.next()), x = a.x + Math.cos(ang) * d, y = a.y + Math.sin(ang) * d;
    if (Math.hypot(x - mid[0], y - mid[1]) > ROAM && Math.hypot(x - mid[0], y - mid[1]) > Math.hypot(a.x - mid[0], a.y - mid[1])) continue;
    if (!open(S, a, x, y, w) || !lineOpen(S, a, w, x, y)) continue;
    a.tx = x; a.ty = y; a.tz = Math.min(band[0] + (band[1] - band[0]) * r.next(), S.floorAt(x, y) - a.bodyD - 0.5); return;
  }
  // (hemmed in: toward the deepest water round it)
  let bx = a.x, by = a.y, bd = -1; for (let k = 0; k < 12; k++) { const x = a.x + Math.cos(k * 0.5236) * 60, y = a.y + Math.sin(k * 0.5236) * 60, d = S.floorAt(x, y); if (d > bd) { bd = d; bx = x; by = y; } }
  a.tx = bx; a.ty = by; a.tz = Math.max(airZ(a), Math.min(band[0] + 2, bd - a.bodyD - 0.5));
}
// (a point ahead in open water: where it keeps going while it comes up for air)
function ahead(S, a, w, d) { for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const x = a.x + Math.cos(a.h + off) * d, y = a.y + Math.sin(a.h + off) * d; if (open(S, a, x, y, w)) { a.tx = x; a.ty = y; return; } } a.tx = a.x; a.ty = a.y; }
function nearBeach(S, a) { let best = null, bd = 1e9; for (const c of S.beach) { const x = (c % S.W + 0.5) * CELL, y = (((c / S.W) | 0) + 0.5) * CELL, d = Math.hypot(x - a.x, y - a.y); if (d < bd && S.floorAt(x, y) >= a.need) { bd = d; best = [x, y]; } } return best; }

// ---------------------------------------------------------------- doing it ----
function act(sim, S, a, dt) {
  const w = sim.world, T = sim.T, tick = sim.tick;
  switch (a.state) {
    case BREATHE: {
      const up = a.z <= airZ(a) + 0.4;
      if (Math.hypot(a.tx - a.x, a.ty - a.y) < 4 + a.len) ahead(S, a, w, 30);
      swim(sim, S, a, dt, up ? a.walk * 0.25 : a.walk * 0.8);
      if (up && a.atAir === 0 && sim.breathLog !== undefined) sim.breathLog.push(a.x, a.y, a.k, a.m, a.id);   // (DINO SOUND 3: up for air, for the Dino Lab's breath: kept only when the engine asks, read by nothing here)
      if (up) { a.atAir += dt; if (a.air >= 0.999 && a.atAir > 8) { a.atAir = 0; a.thinkAt = tick; a.state = WANDER; roamTo(sim, S, a, 150); } } else a.atAir = 0;
      break;
    }
    case FLEE: {
      const h = a.fear; if (!h || !h.alive) { a.thinkAt = tick; swim(sim, S, a, dt, a.walk); break; }
      const ang = Math.atan2(a.y - h.y, a.x - h.x); a.tx = a.x + Math.cos(ang) * 60; a.ty = a.y + Math.sin(ang) * 60; if (!open(S, a, a.tx, a.ty, w)) ahead(S, a, w, 40);
      swim(sim, S, a, dt, a.wind > 0.02 ? a.vtop : a.walk + (a.vtop - a.walk) * EASY);
      if (Math.hypot(h.x - a.x, h.y - a.y) > 150) a.thinkAt = tick;
      break;
    }
    case FOLLOW: { const m = a.momRef; if (!m || !m.alive) { a.thinkAt = tick; break; } a.tx = m.x - Math.cos(m.h) * m.len; a.ty = m.y - Math.sin(m.h) * m.len; a.tz = m.z + 0.5; swim(sim, S, a, dt, Math.min(a.vtop, Math.max(a.walk, m.v * 1.2)), true); if (Math.hypot(m.x - a.x, m.y - a.y) < 2 * m.len) a.thinkAt = tick; break; }
    case COURT: {
      const b = a.target; if (!b || !b.alive || b.k !== a.k) { a.thinkAt = tick; a.target = null; break; }
      a.tx = b.x; a.ty = b.y; a.tz = b.z; swim(sim, S, a, dt, a.walk, true);
      if (Math.hypot(b.x - a.x, b.y - a.y) < a.len + b.len) { const f = a.sex === 1 ? a : b, m = a.sex === 1 ? b : a; if (f.ready && f.gravid === 0 && !f.laying) mate(sim, S, f, m); a.thinkAt = tick; b.thinkAt = tick; }
      break;
    }
    case CHASE: {
      const b = a.target; if (!b || !b.alive || !(b.sea ? canTake(a, b) : canTakeLand(S, a, b))) { a.target = null; a.thinkAt = tick; swim(sim, S, a, dt, a.walk); break; }
      const d = Math.hypot(b.x - a.x, b.y - a.y), lead = Math.min(2, d / Math.max(1, a.vtop));
      // (round thirteen: an animal standing in the shallows is taken at the surface, from the deep water's edge: it never leaves the water)
      a.tx = b.x + b.vx * lead; a.ty = b.y + b.vy * lead; a.tz = b.sea ? b.z : airZ(a);
      if (a.wind <= 0.02 || d > 300 || tick - a.huntT > secs(90)) { a.target = null; a.thinkAt = tick; a.state = WANDER; sim.tally[a.k].ends[1]++; break; }
      // (round thirteen: the last few body lengths to a land animal in the shallows it lunges, into water as shallow as its body is deep (a
      // grown mosasaur 1.3 m), not only water it swims easily in (its usual least, nearly twice that); still in the water, never on land)
      const lunge = !b.sea && d < a.len * 3, need0 = a.need; if (lunge) a.need = Math.max(0.8, a.bodyD);
      swim(sim, S, a, dt, d < a.len * 2 && !lunge ? Math.max(a.walk, b.v * 1.1) : a.vtop, true);
      a.need = need0;
      if (Math.hypot(b.x - a.x, b.y - a.y) < a.len * 0.5 + b.len * 0.5 + 0.5 && (b.sea ? Math.abs(b.z - a.z) < a.bodyD + b.bodyD : a.z < a.bodyD * 2 + 0.5) && tick - a.biteAt > secs(1.5)) { if (b.sea) bite(sim, S, a, b); else biteLand(sim, S, a, b); }
      break;
    }
    case FEED: {
      const c = a.food; if (!c || c.meat < 1 || a.energy >= a.eMax * 0.985) { a.thinkAt = tick; a.state = WANDER; a.food = null; break; }
      a.tx = c.x; a.ty = c.y; a.tz = Math.max(airZ(a), Math.min(c.z, S.floorAt(c.x, c.y) - a.bodyD * 0.6));
      if (Math.hypot(c.x - a.x, c.y - a.y) > a.len * 0.6 + 2) { swim(sim, S, a, dt, a.walk, true); break; }
      // (a shark never stops: it circles the body, tearing at it as it passes; the reptiles hang at it)
      if (a.diveS === 0) { const ang = Math.atan2(a.y - c.y, a.x - c.x) + 0.6; a.tx = c.x + Math.cos(ang) * a.len * 0.6; a.ty = c.y + Math.sin(ang) * a.len * 0.6; swim(sim, S, a, dt, a.walk * 0.35); }
      else swim(sim, S, a, dt, 0.1);
      const kcal = T.meatValue * C.PLANT_KCAL * Math.max(c.by === a.lin ? a.eff[6] : 0, a.eff[5]) * ANIMAL_FOOD, room = (a.eMax - a.energy) / Math.max(1, kcal) + 0.01;
      let kg = a.meatBite * dt / 60 * DAYX; if (kg > room) kg = room; if (kg > c.meat) kg = c.meat; c.meat -= kg;
      gain(sim, a, kg * kcal); sim.tally[a.k].meatKg += kg; if (c.by === a.lin) sim.tally[a.k].meatOwn += kg * kcal; else sim.tally[a.k].meatCarrion += kg * kcal;
      break;
    }
    case FISHING: case GRAZE: {
      const c = a.fishC; if (c < 0) { a.thinkAt = tick; break; }
      const cx = (c % S.W + 0.5) * CELL, cy = (((c / S.W) | 0) + 0.5) * CELL, inCell = Math.abs(a.x - cx) < CELL * 0.6 && Math.abs(a.y - cy) < CELL * 0.6;
      // (it works the cell back and forth, slowly, eating as it goes)
      if (Math.hypot(a.tx - a.x, a.ty - a.y) < 2 + a.len * 0.5) { a.tx = cx + (S.rng.next() - 0.5) * CELL * 1.2; a.ty = cy + (S.rng.next() - 0.5) * CELL * 1.2; if (!open(S, a, a.tx, a.ty, w)) { a.tx = cx; a.ty = cy; } }
      swim(sim, S, a, dt, inCell ? a.walk * 0.55 : a.walk);
      if (!inCell) break;
      let kg, food;
      if (a.what === 'fish') { const amt = w.amt[FISH][c]; kg = Math.min(amt, a.bite * dt / 60 * DAYX * 1.5 * amt / (amt + 20)); w.amt[FISH][c] = amt - kg; food = kg * Q_FISH * C.PLANT_KCAL * a.eff[4] * ANIMAL_FOOD; }
      else { const A = a.what === 'jelly' ? S.jelly : S.weed, amt = A[c], ef = SPECIES[a.k].seaEats[a.what]; kg = Math.min(amt, a.bite * dt / 60 * DAYX * amt / (amt + 10)); A[c] = amt - kg; food = kg * (a.what === 'jelly' ? Q_JELLY * ANIMAL_FOOD : Q_WEED * a.digest) * C.PLANT_KCAL * ef; }
      gain(sim, a, food);
      if (a.energy >= a.eMax * 0.97 || kg < 1e-4) a.thinkAt = tick;
      break;
    }
    case REST: { if (a.diveS > 0) { a.tz = airZ(a) + 0.3; if (Math.hypot(a.tx - a.x, a.ty - a.y) < a.len + 4) { a.tx = a.x; a.ty = a.y; } swim(sim, S, a, dt, Math.min(0.12, a.walk * 0.1)); } else { if (Math.hypot(a.tx - a.x, a.ty - a.y) < a.len + 6) roamTo(sim, S, a, 80); swim(sim, S, a, dt, a.walk * 0.5); } break; }
    default: {
      // (cruising, or a turtle on her way to lay: on to the point it picked)
      swim(sim, S, a, dt, a.walk, !!a.laying);
      // (round thirteen, with her nest on the beach: at the landing she goes ashore)
      if (a.laying && a.layAt && a.layAt.length > 2) { if (Math.hypot(a.layAt[0] - a.x, a.layAt[1] - a.y) < 4 + a.len * 0.5) goAshore(sim, S, a); else if (Math.hypot(a.tx - a.x, a.ty - a.y) < 4 + a.len) a.thinkAt = tick; }
      else if (a.laying && a.layAt && (Math.hypot(a.layAt[0] - a.x, a.layAt[1] - a.y) < 12 + a.len || (Math.hypot(a.layAt[0] - a.x, a.layAt[1] - a.y) < 150 && S.floorAt(a.x, a.y) < 2 * a.need))) lay(sim, S, a);
      else if (Math.hypot(a.tx - a.x, a.ty - a.y) < 4 + a.len) a.thinkAt = tick;
    }
  }
}
// SWIMMING: toward (tx, ty, tz) at speed v, turning no faster than its body can; it looks ahead for shallows and the shore
// and turns away from them in time, so it never swims into the island; up or down at a slant, never past the surface or the floor
function swim(sim, S, a, dt, v, route = false) {
  const w = sim.world; let gx = a.tx, gy = a.ty;
  if (route) { const p = wayTo(sim, S, a, w, a.tx, a.ty); gx = p[0]; gy = p[1]; }
  const dx = gx - a.x, dy = gy - a.y, d = Math.hypot(dx, dy);
  if (v > d / dt && gx === a.tx && gy === a.ty) v = d / dt;
  if (a.wind <= 0.02 && v > a.walk + (a.vtop - a.walk) * EASY) v = a.walk + (a.vtop - a.walk) * EASY;
  const turn = a.turnR * (v > a.walk * 1.2 ? 1.4 : 1) * dt;
  let want = d > 0.01 ? Math.atan2(dy, dx) : a.h;
  // (shore ahead: of the headings it can turn to this step, the open one nearest the way it wants)
  const look = Math.max(a.len * 1.5, v * dt + a.len), wrap = (x) => ((x + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  let h = a.h + Math.max(-turn, Math.min(turn, wrap(want - a.h)));
  if (v > 0.05 && !open(S, a, a.x + Math.cos(h) * look, a.y + Math.sin(h) * look, w)) {
    let bh = null, bs = 1e9;
    for (let k = 1; k <= 12; k++) for (const sg of [1, -1]) { const hh = a.h + sg * k * Math.PI / 12; if (!open(S, a, a.x + Math.cos(hh) * look, a.y + Math.sin(hh) * look, w)) continue; const s = Math.abs(wrap(hh - want)) + k * 0.05; if (s < bs) { bs = s; bh = hh; } }
    if (bh === null) bh = a.h + Math.PI;
    h = a.h + Math.max(-turn, Math.min(turn, wrap(bh - a.h)));
    if (!open(S, a, a.x + Math.cos(h) * look * 0.5, a.y + Math.sin(h) * look * 0.5, w)) v = Math.min(v, a.walk * 0.3);
  }
  a.h = wrap(h);
  // (a long step that would end on a shallow is cut to half, then a quarter: in a small deep pocket among shallows it
  // swims on in shorter strokes rather than stopping)
  let moved = false;
  for (const f of [1, 0.5, 0.25]) { const nx = a.x + Math.cos(a.h) * v * dt * f, ny = a.y + Math.sin(a.h) * v * dt * f; if (open(S, a, nx, ny, w)) { a.x = nx; a.y = ny; a.stuckN = 0; moved = true; break; } }
  if (!moved && v > 0.05 && ++a.stuckN > 2) {
    // (hemmed in on a shallow patch: it turns toward the deepest water close round it and edges out that way)
    let bh = a.h + Math.PI, bd = -1;
    for (let k = 0; k < 16; k++) { const hh = k * Math.PI / 8; for (const r of [1, 3, 6, 12]) { const x = a.x + Math.cos(hh) * r, y = a.y + Math.sin(hh) * r; if (!open(S, a, x, y, w)) break; const f = S.floorAt(x, y) + r * 0.05; if (f > bd) { bd = f; bh = hh; } } }
    a.h = a.h + Math.max(-turn * 3, Math.min(turn * 3, wrap(bh - a.h)));
    const ex = a.x + Math.cos(a.h) * Math.min(1.5, v * dt), ey = a.y + Math.sin(a.h) * Math.min(1.5, v * dt);
    if (open(S, a, ex, ey, w)) { a.x = ex; a.y = ey; }
  }
  // (depth: toward its depth at a slant, under the floor's reach and never above the air line)
  const fl = S.floorAt(a.x, a.y), zmax = Math.max(airZ(a), fl - a.bodyD * 0.6 - 0.3), tz = Math.max(airZ(a), Math.min(zmax, a.tz));
  const vz = upRate(a) * dt;
  a.z += Math.max(-vz, Math.min(vz, tz - a.z)); if (a.z > zmax) a.z = zmax; if (a.z < airZ(a)) a.z = airZ(a);
}
// THE WAY ROUND: when what it is after lies behind a headland or across a shallow bar, it finds the way round through water deep
// enough for it (a search over the 20 m squares), and swims to the farthest point of that way it can see straight from where it is
function wayTo(sim, S, a, w, x, y) {
  if (lineOpen(S, a, w, x, y)) { a.route = null; return [x, y]; }
  let r = a.route; const tick = sim.tick;
  if (!r || Math.hypot(r.gx - x, r.gy - y) > 60 || tick - r.at > 120) r = a.route = makeRoute(S, a, x, y, tick);
  if (!r || !r.cells.length) return [x, y];
  const cx = (c) => (c % S.W + 0.5) * CELL, cy = (c) => (((c / S.W) | 0) + 0.5) * CELL, L = r.cells.length;
  while (r.i < L - 1 && Math.hypot(cx(r.cells[r.i]) - a.x, cy(r.cells[r.i]) - a.y) < CELL * 1.5) r.i++;
  for (let j = Math.min(L - 1, r.i + 12); j > r.i; j--) { const px = cx(r.cells[j]), py = cy(r.cells[j]); if (lineOpen(S, a, w, px, py)) return [px, py]; }
  return [cx(r.cells[r.i]), cy(r.cells[r.i])];
}
function makeRoute(S, a, x, y, tick) {
  const W = S.W, H = S.H, need = a.need + 0.3, start = ((a.y / CELL) | 0) * W + ((a.x / CELL) | 0), goal = ((y / CELL) | 0) * W + ((x / CELL) | 0);
  if (!S.mark) { S.mark = new Int32Array(S.N); S.par = new Int32Array(S.N); S.q = new Int32Array(S.N); S.stamp = 0; }
  const M = S.mark, P = S.par, Q = S.q, st = ++S.stamp; let h = 0, t = 0; Q[t++] = start; M[start] = st; P[start] = -1;
  let found = -1;
  while (h < t) { const c = Q[h++]; if (c === goal) { found = c; break; } const cxx = c % W, cyy = (c / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = cxx + dx, ny = cyy + dy; if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) continue;
      const n = ny * W + nx; if (M[n] === st || (S.d20[n] < need && n !== goal)) continue; M[n] = st; P[n] = c; Q[t++] = n; } }
  if (found < 0) return { cells: [], i: 0, gx: x, gy: y, at: tick };
  const cells = []; for (let c = found; c >= 0; c = P[c]) cells.push(c); cells.reverse();
  return { cells, i: 0, gx: x, gy: y, at: tick };
}
function gain(sim, a, food) { sim.tally[a.k].food += food; a.energy += food; if (a.energy > a.eMax) a.energy = a.eMax; }

// ---------------------------------------------------------------- a bite ----
function bite(sim, S, a, b) {
  const tick = sim.tick; a.biteAt = tick; b.hitBy = a; b.hitAt = tick;
  tell(sim, a, EV.HIT, b.k, 1, b.id); tell(sim, b, EV.STRUCK, a.k, 1, a.id);
  const harm = 0.55 * a.strike / Math.max(0.01, b.tough) * (0.6 + 0.8 * S.rng.next());
  b.health -= harm; b.bleed = Math.max(b.bleed, Math.min(1, harm)); b.thinkAt = tick; b.hit = tick;
  if (b.health <= 0) { const c = seaDie(sim, S, b, CAUGHT); if (c) { c.by = a.lin; a.kills++; sim.lines[a.lin].kills++; sim.lines[a.lin].killKg += b.m; sim.tally[a.k].ends[0]++; tell(sim, a, EV.KILL, b.k, b.grow < 1 ? 1 : 0, b.id); a.state = FEED; a.food = c; a.target = null; } else { a.state = WANDER; a.target = null; a.thinkAt = tick; } }
}

// ---------------------------------------------------------------- young ----
function mate(sim, S, f, m) {
  const T = sim.T, tick = sim.tick, sw = SPECIES[f.k].swim;
  f.gravid = tick + Math.round((T.gravidYears + (sw.live ? T.incubateYears : 0)) * TPY); f.mate = m; f.lastBred = tick; f.ready = false; f.state = WANDER;
  tell(sim, f, EV.MATED, 0, 0, m.id); tell(sim, m, EV.MATED, 0, 0, f.id); sim.tally[f.k].matings++;
  m.energy -= m.eMax * 0.02; S.room[f.k] = Math.max(0, S.room[f.k] - 1);
}
// (her time: born alive in the water beside her, or, a turtle, she sets off to lay at the sea's edge by a beach)
function young(sim, S, a) {
  const sw = SPECIES[a.k].swim;
  if (!sw.live) { a.gravid = 0; a.laying = true; a.layAt = null; a.thinkAt = sim.tick; return; }
  a.gravid = 0; const kids = brood(sim, S, a); if (!kids) return;
  for (let i = 0; i < kids.n; i++) { const b = baby(sim, S, a, kids, i, a.x + (S.rng.next() - 0.5) * a.len, a.y + (S.rng.next() - 0.5) * a.len, a.z, a.x, a.y); if (a.careSteps > TPD) { b.momRef = a; a.dependents++; } }
  sim.lines[a.lin].hatched += kids.n; sim.tally[a.k].hatched += kids.n; a.kids += kids.n; tell(sim, a, EV.HATCHED, kids.n);
}
// (how many: her kind's number, cut to the room her kind has (each sex its own half), paid for from her reserves)
function brood(sim, S, a) {
  const T = sim.T, sw = SPECIES[a.k].swim; let rF = S.roomF ? S.roomF[a.k] : 1e9, rM = S.roomM ? S.roomM[a.k] : 1e9;
  const room = T.handCrowd > 0 ? rF + rM : 1e9, cost = sw.born * T.eggFood * 1.5, can = Math.min(sw.young * cost, a.energy * 0.6);
  const n = Math.min(room, Math.max(1, Math.round(sw.young * can / (sw.young * cost) * (T.handEggs > 0 ? 1 + T.handEggs * S.few[a.k] : 1))));
  a.energy -= Math.min(can, cost * n); const mate = a.mate; a.mate = null;
  if (n < 1 || room < 1) { sim.tally[a.k].crowdNoClutch = (sim.tally[a.k].crowdNoClutch || 0) + 1; return null; }
  const sexes = []; for (let i = 0; i < n; i++) { const f = T.crowdSex > 0 && T.handCrowd > 0 ? rF > rM || (rF === rM && S.rng.next() < 0.5) : S.rng.next() < 0.5; sexes.push(f ? 1 : 0); if (f) rF--; else rM--; }
  if (S.roomF) { S.roomF[a.k] = Math.max(0, rF); S.roomM[a.k] = Math.max(0, rM); } S.room[a.k] = Math.max(0, S.room[a.k] - n + 1);
  sim.lines[a.lin].eggs += n; sim.tally[a.k].eggs += n; sim.tally[a.k].clutches++;
  return { n, sexes, momG: a.g, dadG: mate ? mate.g : a.g, momId: a.id, dadId: mate ? mate.id : 0, gen: a.gen + 1, form: a.form, mother: a };
}
function baby(sim, S, mom, kids, i, x, y, z, sx, sy, dry = false) {
  // (born or hatched where the water is deep enough for it; else at the safe spot given, its mother's or its nest's)
  // (round thirteen: a hatchling from a nest on the beach hatches on the sand, at the nest)
  if (!dry && S.floorAt(x, y) < 1.2) { x = sx; y = sy; }
  const G2 = sim.S.genetics, b = makeSwimmer(sim, S, mom ? mom.k : kids.k, mom ? mom.lin : kids.lin, inherit(kids.momG, kids.dadG, S.rng, G2.mutation, G2.lookMutation), x, y, z, 0);
  b.sex = kids.sexes[i]; b.form = kids.form | 0; b.gen = kids.gen; b.mom = kids.momId; b.dad = kids.dadId; b.mother = kids.mother; b.lastBred = -1e9; b.bornX = x; b.bornY = y;
  tell(sim, b, EV.BORN, 0, 0, kids.momId); S.animals.push(b); S.due = Math.min(S.due, b.next); return b;
}
// (a turtle at the sea's edge lays her eggs there; they hatch after the eggs' time and the young swim off. Small egg eaters take
// a share of them, as of an unguarded nest on land ("Eggs lost a year"). Question 2: as now, she lays at the water's edge)
function lay(sim, S, a) {
  a.laying = false; const kids = brood(sim, S, a); a.layAt = null; a.thinkAt = sim.tick; if (!kids) return;
  kids.k = a.k; kids.lin = a.lin;
  S.nests.push({ ...kids, x: a.x, y: a.y, k: a.k, lin: a.lin, alive: true, hatchAt: sim.tick + Math.round(sim.T.incubateYears * TPY), lossAt: sim.tick + Math.round(TPY / 20) });
  tell(sim, a, EV.LAID, kids.n, 0);
}
function hatchSea(sim, S) {
  const T = sim.T, tick = sim.tick;
  for (const q of S.nests) { if (!q.alive) continue;
    if (tick >= q.lossAt) { q.lossAt += Math.round(TPY / 20); const p = T.nestLoss / 20; let left = 0; for (let i = 0; i < q.n; i++) if (S.rng.next() >= p) { q.sexes[left] = q.sexes[i]; left++; } q.n = left; }
    if (q.n < 1) { q.alive = false; continue; }
    if (tick >= q.hatchAt) { const mom = q.mother && q.mother.alive ? q.mother : null;
      // (round thirteen: from a nest on the beach the hatchlings dig out on the sand and run down to the sea, each its own way to the water)
      if (q.dry) { for (let i = 0; i < q.n; i++) { const b = baby(sim, S, mom, q, i, q.x + (S.rng.next() - 0.5) * 1.5, q.y + (S.rng.next() - 0.5) * 1.5, 0, q.x, q.y, true); runToSea(sim, S, b, q); }
        sim.tally[q.k].ranToSea += q.n; sim.note(q.n + ' ' + sim.lines[q.lin].name + ' hatchling' + (q.n === 1 ? '' : 's') + ' dug out of a nest on the beach and ran for the sea'); }
      else for (let i = 0; i < q.n; i++) baby(sim, S, mom, q, i, q.x + (S.rng.next() - 0.5) * 10, q.y + (S.rng.next() - 0.5) * 10, 0.5, q.x, q.y);
      sim.lines[q.lin].hatched += q.n; sim.tally[q.k].hatched += q.n; if (mom) { mom.kids += q.n; tell(sim, mom, EV.HATCHED, q.n); } q.alive = false; if (q.dry) q.n = 0; } }
  S.nests = S.nests.filter((q) => q.alive);
}

// ---------------------------------------------------------------- death, and the bodies on the sea floor ----
export function seaDie(sim, S, a, cause) {
  if (!a.alive) return null;
  const T = sim.T;
  // ("Fewer means less death", as on land, with the sea's own dice: a kind below its family is spared some of its deaths)
  const fewK = T.handDeathSex > 0 ? Math.max(S.few[a.k], T.handDeathSex * S.fewSex[a.k * 2 + a.sex]) : S.few[a.k];
  if (cause !== REMOVED && T.handDeath > 0 && fewK > 0 && S.rng.next() < Math.min(0.95, T.handDeath * fewK)) {
    if (a.health < 0.3) a.health = 0.3; if (a.energy < 0.3 * a.eMax) a.energy = 0.3 * a.eMax; a.bleed = 0;
    for (const h of S.animals) if (h.target === a) { h.target = null; h.state = WANDER; h.thinkAt = sim.tick; }
    sim.tally[a.k].spared[cause]++; tell(sim, a, EV.SPARED, cause); return null;
  }
  a.alive = false; a.cause = cause; a.v = 0;
  tell(sim, a, EV.DIED, cause, a.hitBy ? a.hitBy.k : -1, a.hitBy ? a.hitBy.id : 0);
  if (a.sex === 1 && a.grow >= 1) { const Y = sim.tally[a.k]; Y.femDied++; Y.femRaised += a.raised; if (a.bornX >= 0) { Y.femDiedBorn++; Y.femRaisedBorn += a.raised; } (sim.femLives || (sim.femLives = [])).push(a.life = [a.k, a.raised, a.bornX >= 0 ? 1 : 0, cause]); }
  const ln = sim.lines[a.lin]; ln.deaths[cause]++; if (a.grow < 1) { ln.diedYoung++; ln.deathsYoung[cause]++; sim.tally[a.k].yDeaths[cause * 3 + bandOf(a.grow)]++; }
  sim.tally[a.k].deaths[cause * 3 + (a.grow < 1 ? 0 : sim.tick - a.born > 0.75 * a.lifeSteps ? 2 : 1)]++;
  if (failOn(T) && failOf(sim, a) > 0) sim.tally[a.k].veryOld[cause === OLD ? 0 : cause === CAUGHT ? 1 : 2]++;
  if (a.momRef !== null) { a.momRef.dependents--; a.momRef = null; }
  for (const h of S.animals) if (h.target === a) { h.target = null; h.thinkAt = sim.tick; }
  if (cause === REMOVED) return null;
  const meat = a.m * T.meatShare * (cause === HUNGER ? 0.6 : 1); sim.tally[a.k].meatMade += meat;
  // (round thirteen: one that dies on the sand (a hatchling caught on its run, a turtle on the beach) is a body on the land, where the land's
  // hunters and scavengers eat it, by the land's rules)
  if (a.shore > 0 && a.dry) { const w = sim.world, cell = w.cellAt(a.x, a.y), c = { x: a.x, y: a.y, bank: w.bank[cell], meat, kg0: meat, lin: a.lin, k: a.k, born: sim.tick, sick: false, len: a.len, by: -1, open: false };
    sim.carcasses.push(c); sim.tally[a.k].takenAshore += cause === CAUGHT ? 1 : 0; if (cause === CAUGHT && a.hitBy) sim.tally[a.hitBy.k].tookAshore++; return c; }
  // (it sinks: to the floor, at its body's pace, and lies there until eaten or rotted)
  const c = { x: a.x, y: a.y, z: a.z, floor: Math.max(a.z, S.floorAt(a.x, a.y) - a.bodyD * 0.5), meat, kg0: meat, lin: a.lin, k: a.k, born: sim.tick, len: a.len, by: -1, id: a.id, h: a.h };
  S.carcasses.push(c);
  return c;
}
function rotSea(sim, S) {
  const C2 = S.carcasses, maxAge = sim.T.rotDays * 2 * TPD; let k = 0;
  for (const c of C2) { c.meat *= sim.rot10; c.z = Math.min(c.floor, c.z + 0.3 * TPD / 10 * TICK); if (c.meat >= 1 && sim.tick - c.born < maxAge) C2[k++] = c; }
  C2.length = k;
}

// ================================================================ ROUND THIRTEEN: THE SEA MEETS THE LAND ====
// The game's maker's three answers (2026-12-14), each with its own switch in the Costs window (group "The sea and the land"):
//   seaHunt: "The mosasaur may take a land animal standing or swimming in the sea, if it is no more than half its weight; the shark only a
//     young or weak one" (meal, CHASE, biteLand; the land animal's side is behaviour.js struckFromSea);
//   turtleNest: "She crawls up the sand and digs a nest you can see; the land's egg eaters can dig it up, and the hatchlings run down to
//     the sea" (nestSite, goAshore, shoreStep, runToSea; the nest is in the land's list of nests too, so the land's egg eaters find it by
//     their own rules; on the sand she and her hatchlings are prey to the land's hunters by the land's rules (behaviour.js think), and a
//     whole grown turtle is too hard for them by the shell rule he kept);
//   seaFish: "Both: Spinosaurus wades into the shallow sea to fish, and the Pteranodons skim it" (bestSpot, wadeOf, skim; behaviour.js).
// With all three at 0 the land's run is bit for bit as without the sea (a test checks it).

// (the distance from the water's edge of every land cell of the land file near the sea, metres, to 255; worked out when first asked for)
function fromSea(S) {
  if (S.fromSea) return S.fromSea;
  const fn = S.fn, K = S.K, D = new Uint8Array(fn * fn).fill(255), Q = new Int32Array(fn * fn); let h = 0, t = 0;
  for (let f = 0; f < fn * fn; f++) if (K[f] === 0) { D[f] = 0; Q[t++] = f; }
  while (h < t) { const f = Q[h++], i = f % fn, j = (f / fn) | 0, d = D[f] + S.fc; if (d > 254) continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= fn || jj >= fn) continue; const q = jj * fn + ii; if (D[q] <= d) continue; D[q] = d; Q[t++] = q; } }
  return (S.fromSea = D);
}
const fineAt = (S, x, y) => { const i = Math.floor(x / S.fc), j = Math.floor(y / S.fc); return i < 0 || j < 0 || i >= S.fn || j >= S.fn ? -1 : j * S.fn + i; };
// (is the straight crawl from one place to another all sand or sea, never steeper than a turtle can drag herself up)
function crawlOpen(S, x0, y0, x1, y1) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 2);
  for (let k = 0; k <= n; k++) { const f = fineAt(S, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); if (f < 0) return false; const kk = S.K[f]; if (kk !== 0 && kk !== 1) return false; if (kk === 1 && S.slope[f] > 20) return false; }
  return true; }
// THE NEST'S PLACE: by the beach nearest her, the nearest stretch of sand NEST_NEAR to NEST_FAR metres up from the water, no steeper than
// 15 degrees, with a straight crawl to it from water deep enough for her. [landing x, y, nest x, y]; null if that beach has none
function nestSite(sim, S, a) {
  const B = nearBeach(S, a); if (!B) return null;
  const D = fromSea(S), fc = S.fc, fn = S.fn, ci = Math.floor(B[0] / fc), cj = Math.floor(B[1] / fc), R = Math.ceil(120 / fc), cand = [];
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= fn || j >= fn) continue; const f = j * fn + i;
    if (S.K[f] !== 1 || D[f] < NEST_NEAR || D[f] > NEST_FAR || S.slope[f] > 15) continue; cand.push([Math.hypot(di, dj), (i + 0.5) * fc, (j + 0.5) * fc]); }
  cand.sort((p, q) => p[0] - q[0]);
  // (a little of her own choosing: one of the nearest few, by the sea's dice)
  const most = Math.min(40, cand.length), off = most ? S.rng.int(Math.min(4, most)) : 0;
  for (let t = 0; t < most; t++) { const pick = cand[(t + off) % most], nx = pick[1], ny = pick[2];
    let best = null, bd = 1e9;
    for (let k = 0; k < 24; k++) { const ang = k * Math.PI / 12; for (let r = 4; r <= 70; r += 2) { const x = nx + Math.cos(ang) * r, y = ny + Math.sin(ang) * r; if (S.floorAt(x, y) >= a.need + 0.3) { if (r < bd && crawlOpen(S, x, y, nx, ny)) { bd = r; best = [x, y]; } break; } } }
    if (best) return [best[0], best[1], nx, ny]; }
  return null;
}
// (at the landing she leaves the water: on the sand she crawls)
function goAshore(sim, S, a) {
  a.shore = SHORE_UP; a.state = WANDER; a.why = WHY_UP_BEACH; a.target = null; a.fear = null; a.tx = a.layAt[2]; a.ty = a.layAt[3]; a.landX = a.layAt[0]; a.landY = a.layAt[1];
  a.tz = 0; fitSwimmer(sim, a); sim.tally[a.k].beachNests++; S.ashore.push(a); a.next = sim.tick + 1; S.due = Math.min(S.due, a.next);
  tell(sim, a, EV.ASHORE, 0, 0);
}
// (a hatchling sets off from the nest for the water: the way its mother came up, each a little to one side, straight down the sand)
function runToSea(sim, S, b, q) {
  b.shore = SHORE_RUN; b.dry = true; b.state = WANDER; b.why = WHY_RUN_SEA; b.z = b.z0 = b.tz = 0; fitSwimmer(sim, b);
  const ex = q.entry[0], ey = q.entry[1], ang = Math.atan2(ey - q.y, ex - q.x) + (S.rng.next() - 0.5) * 0.6, d = Math.hypot(ex - q.x, ey - q.y);
  const tx = q.x + Math.cos(ang) * d, ty = q.y + Math.sin(ang) * d; if (crawlOpen(S, q.x, q.y, tx, ty) && S.floorAt(tx, ty) > 0) { b.tx = tx; b.ty = ty; } else { b.tx = ex; b.ty = ey; }
  b.h = Math.atan2(b.ty - b.y, b.tx - b.x); b.landX = b.tx; b.landY = b.ty; b.next = sim.tick + 1 + S.rng.int(4); S.due = Math.min(S.due, b.next);
}
// ONE STEP ON THE SAND: up the beach, dig, lay, cover, back down to the water; a hatchling's run. Steps of a second crawling (half a
// second for a running hatchling, as the land's hunters may be after it), four seconds at the nest
function shoreStep(sim, S, a) {
  const tick = sim.tick, w = sim.world; let L = 2, v = 0;
  a.x0 = a.x; a.y0 = a.y; a.z0 = a.z; a.last = tick;
  const crawl = (tx, ty, dt) => { const d = Math.hypot(tx - a.x, ty - a.y); if (d < 0.05) return d; const s = Math.min(d, a.walk * dt); a.h = Math.atan2(ty - a.y, tx - a.x); a.x += Math.cos(a.h) * s; a.y += Math.sin(a.h) * s; v = s / dt; return d - s; };
  if (a.shore === SHORE_RUN) L = 1; else if (a.shore === SHORE_DIG || a.shore === SHORE_LAY || a.shore === SHORE_COVER) L = 8;
  const dt = L * TICK;
  switch (a.shore) {
    case SHORE_UP: if (crawl(a.tx, a.ty, dt) < 0.3) { a.shore = SHORE_DIG; a.why = WHY_DIG; a.until = tick + secs(DIG_S); } break;
    case SHORE_DIG: if (tick >= a.until) { a.shore = SHORE_LAY; a.why = WHY_LAY; a.until = tick + secs(LAY_S); } break;
    case SHORE_LAY: if (tick >= a.until) { layAshore(sim, S, a); a.shore = SHORE_COVER; a.why = WHY_COVER; a.until = tick + secs(COVER_S); } break;
    case SHORE_COVER: if (tick >= a.until) { a.shore = SHORE_DOWN; a.why = WHY_DOWN_BEACH; a.tx = a.landX; a.ty = a.landY; } break;
    case SHORE_DOWN: case SHORE_RUN: {
      const left = crawl(a.tx, a.ty, dt);
      // (back in water deep enough for it, it swims: a turtle home from her nest, a hatchling that has made it to the sea)
      if (S.floorAt(a.x, a.y) >= a.need || left < 0.3) {
        if (S.floorAt(a.x, a.y) < a.need) { a.x = a.tx; a.y = a.ty; }
        const run = a.shore === SHORE_RUN; a.shore = 0; a.dry = false; a.laying = false; a.layAt = null; fitSwimmer(sim, a); a.state = WANDER; a.why = 0; a.z = a.tz = airZ(a); a.thinkAt = tick;
        if (run) { sim.tally[a.k].reachedSea++; tell(sim, a, EV.TO_SEA, 0, 0); }
      }
      break; }
  }
  a.dry = a.shore > 0 && S.floorAt(a.x, a.y) <= 0;
  if (a.shore > 0) { a.z = 0; a.tz = 0; }
  a.vx = (a.x - a.x0) / dt; a.vy = (a.y - a.y0) / dt; a.vz = 0; a.v = v; a.cell = w.cellAt(a.x, a.y); a.bank = w.bank[a.cell];
  a.next = tick + L;
}
// (she lays in the chamber she has dug: a nest on the land, at its place, in the land's list too, so the land's egg eaters find it)
function layAshore(sim, S, a) {
  a.laying = false; const kids = brood(sim, S, a); if (!kids) return;
  kids.k = a.k; kids.lin = a.lin; const w = sim.world, cell = w.cellAt(a.x, a.y);
  const q = { ...kids, x: a.x, y: a.y, k: a.k, lin: a.lin, alive: true, hatchAt: sim.tick + Math.round(sim.T.incubateYears * TPY), lossAt: sim.tick + Math.round(TPY / 20),
    sea: true, dry: true, entry: [a.landX, a.landY], cell, bank: w.bank[cell], each: SPECIES[a.k].swim.born, mom: null, laid: sim.tick, n0: kids.n, momId: a.id };
  S.nests.push(q); sim.nests.push(q); sim.tally[a.k].beachEggs += kids.n;
  tell(sim, a, EV.LAID, kids.n, 0);
}
// (the fisher's wading spots: points in the shallow sea, every 8 m along the shore, no more than WADE_MOST deep, each with the land it
// wades out from and the sea's 20 m square whose fish it eats there; worked out when first asked for)
const WADE_MOST = 2.6;
function spotsOf(sim, S) {
  if (S.spots) return S.spots;
  const w = sim.world, fn = S.fn, fc = S.fc, K = S.K, out = { x: [], y: [], d: [], sx: [], sy: [], c: [] };
  for (let j = 1; j < fn - 1; j += 2) for (let i = 1; i < fn - 1; i += 2) { const f = j * fn + i; if (K[f] !== 0) continue; const x = (i + 0.5) * fc, y = (j + 0.5) * fc, d = S.floorAt(x, y); if (d < 0.3 || d > WADE_MOST) continue;
    // (the sea's square with fish nearest it)
    let c = w.cellAt(x, y); if (w.nod[c] !== 1) { let bc = -1, bd = 1e9; const cx = (x / CELL) | 0, cy = (y / CELL) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = cx + dx, yy = cy + dy; if (xx < 0 || yy < 0 || xx >= w.W || yy >= w.H) continue; const q = yy * w.W + xx; if (w.nod[q] !== 1) continue; const dd = Math.hypot((xx + 0.5) * CELL - x, (yy + 0.5) * CELL - y); if (dd < bd) { bd = dd; bc = q; } } c = bc; }
    if (c < 0 || !(w.cap[FISH][c] > 0)) continue;
    // (the nearest ground a big body walks on, within 20 m, and wading from there no deeper than here all the way)
    let sx = -1, sy = 0, sd = 1e9; for (let dj = -5; dj <= 5; dj++) for (let di = -5; di <= 5; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= fn || jj >= fn) continue; const q = jj * fn + ii; if (K[q] === 0 || K[q] === 6 || K[q] === 5 || S.slope[q] > 35) continue; const dd = Math.hypot(di, dj); if (dd < sd) { sd = dd; sx = (ii + 0.5) * fc; sy = (jj + 0.5) * fc; } }
    if (sx < 0 || !w.onMain(sx, sy, 2000)) continue;
    let ok = true; const n = Math.ceil(Math.hypot(x - sx, y - sy) / 2); for (let k = 1; k < n && ok; k++) { const px = sx + (x - sx) * k / n, py = sy + (y - sy) * k / n, ff = fineAt(S, px, py); if (ff < 0 || K[ff] === 5 || K[ff] === 6 || (K[ff] === 0 && S.floorAt(px, py) > d + 0.15)) ok = false; }
    if (!ok) continue;
    out.x.push(x); out.y.push(y); out.d.push(d); out.sx.push(sx); out.sy.push(sy); out.c.push(c); }
  out.n = out.x.length; return (S.spots = out);
}
// (how deep a wader stands in: to about its belly, two thirds of its hip height (a grown Spinosaurus 1.6 m); its hip by its length)
export function wadeOf(a) { const sp = SPECIES[a.k], z = SIZES[sp.real], L0 = realLen(sp.real); return 0.7 * (z && z.hip ? z.hip * a.len / L0 : a.ht * 0.5); }
// (the best spot it can wade at within `rc` 20 m squares, as the fisher picks its water: the most fish, the nearer the better)
function bestSpot(sim, S, a, rc) {
  const P = spotsOf(sim, S), amt = sim.world.amt[FISH], wade = a.wade, tick = sim.tick; let best = -1, bv = 0;
  for (let i = 0; i < P.n; i++) { if (P.d[i] > wade) continue; const dx = P.sx[i] - a.x, dy = P.sy[i] - a.y; if (Math.abs(dx) > rc * CELL || Math.abs(dy) > rc * CELL) continue; const d = Math.hypot(dx, dy) / CELL; if (d > rc) continue;
    if (tick < a.seaShunT && Math.abs(P.sx[i] - P.sx[a.seaShun]) + Math.abs(P.sy[i] - P.sy[a.seaShun]) < 60) continue;
    const m = amt[P.c[i]]; if (m <= FISH_LOW) continue; const v = m / (1 + 0.3 * d); if (v > bv) { bv = v; best = i; } }
  return best < 0 ? null : { i: best, v: bv, x: P.x[best], y: P.y[best], sx: P.sx[best], sy: P.sy[best], c: P.c[best], d: P.d[best] };
}
// (whom a sea hunter may take of the land's animals: one standing or swimming in the sea, no more than half its weight; for the shark only a
// young or weak one (young, hurt or very old, as it takes among swimmers))
export function canTakeLand(S, h, b) {
  const tk = SPECIES[h.k].swim.takes; if (tk === 'none' || !b.alive || b.flies || b.sea || b.m > h.m * 0.5 || S.floorAt(b.x, b.y) <= 0) return false;
  return tk === 'weak' ? weak(b) : true;
}
// (a sea hunter's bite on a land animal in the shallows: the land's rules for the blow (behaviour.js); killed, its body is the sea's, at the
// hunter's jaws, where it sinks and is eaten by the sea's rules)
function biteLand(sim, S, a, b) {
  const tick = sim.tick; a.biteAt = tick;
  const harm = 0.55 * a.strike / Math.max(0.01, b.tough) * (0.6 + 0.8 * S.rng.next());
  const land = struckFromSea(sim, a, b, harm);
  if (b.alive) return;
  const meat = land ? land.meat : b.m * sim.T.meatShare, x = a.x + Math.cos(a.h) * a.len * 0.4, y = a.y + Math.sin(a.h) * a.len * 0.4, ok = S.floorAt(x, y) >= a.need;
  const c = { x: ok ? x : a.x, y: ok ? y : a.y, z: a.z, floor: Math.max(a.z, S.floorAt(ok ? x : a.x, ok ? y : a.y) - 0.3), meat, kg0: meat, lin: b.lin, k: b.k, born: tick, len: b.len, by: a.lin, id: b.id, h: a.h, land: true };
  S.carcasses.push(c); a.kills++; sim.lines[a.lin].kills++; sim.lines[a.lin].killKg += b.m; sim.tally[a.k].ends[0]++;
  sim.tally[a.k].killsBy[b.k * 3 + (b.grow < 1 ? 0 : tick - b.born > 0.75 * b.lifeSteps ? 2 : 1)]++; sim.tally[a.k].tookLand++; sim.tally[b.k].takenBySea++;
  tell(sim, a, EV.KILL, b.k, b.grow < 1 ? 1 : 0, b.id); sim.note('A ' + sim.lines[a.lin].name + ' took ' + (b.grow < 1 ? 'a young ' : 'a ') + sim.lines[b.lin].name + ' in the shallows');
  a.state = FEED; a.food = c; a.target = null;
}
// (the page's card: the swimmer's depth, the floor under it, its breath)
// (round thirteen: on the sand, where she is in her time ashore (SHORE_*), and her nest on the beach (eggs left, days to hatching, dug into))
export function seaCard(S, a, sim) {
  const q = sim ? S.nests.filter((n) => n.dry && n.alive && n.momId === a.id).pop() : null;
  return { depth: a.z, floor: S.floorAt(a.x, a.y), air: a.diveS > 0 ? a.air : -1, diveMin: a.diveS / 60, cruise: a.walk, burst: a.vtop, shore: a.shore,
    nest: q ? { eggs: q.n, laid: q.n0, days: Math.max(0, (q.hatchAt - sim.tick) / TPD), dug: q.n0 - q.n } : null }; }
// (an animal by its number, land or sea)
export const findAny = (sim, id) => sim.animals.find((a) => a.id === id) || (sim.sea ? sim.sea.animals.find((a) => a.id === id) : null) || null;
