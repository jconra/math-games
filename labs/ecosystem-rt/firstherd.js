// A HERD SET DOWN WHERE A PAGE ASKS as a run begins (Mathozoic Island, slice 1: dinosaurs in sight of the door as it opens). `world.first`
// { kind, spots: [[x, z, h], ...] } in a run's settings: the run's OWN family of that kind, the very animals it would have had, stands on
// those spots at sunrise instead of where the dice put it (x, z in metres from the island's middle; h the way each faces, 0 along +x, a
// quarter turn along +z). Nothing else is any different: no animal more or fewer, none held anywhere, and from the first tick on they
// feed, drink, rest and wander as every other animal does. Only plant eaters are set down. Draws no dice; with no `first` asked for (every page
// but the game) this is never called and a run is the same run (tests/firstherd.test.mjs).
// Who goes where: the biggest grown one on the first spot, a young one, if there is one, on the next, then the other grown ones, then
// the other young; one whose time is up before the next sunrise stays where the dice put it (a page's first sight is no deathbed). A spot taken by a trunk, a boulder or water for that body: the nearest free ground round it, to LOOK metres; else the next spot.
import { SPECIES } from './species.js?v=36';
import { inObstacle } from './physics.js?v=35';
import { endTick, failOn } from './animals.js?v=36';
import { TPD, CELL } from './world.js?v=35';

export const LOOK = 6;
const RAD = Math.PI / 180, clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// (which kinds live on plants first of all, on the land: the small mammal eats insects, and is not one)
export const eatsPlants = (sp) => !sp.meat && !sp.sea && !sp.flies && Math.max(sp.eats.low || 0, sp.eats.shrub || 0, sp.eats.high || 0) > Math.max(sp.eats.insects || 0, sp.eats.fish || 0, sp.eats.carrion || 0);
// (the family of a kind, in the order they are set down)
function familyOf(sim, k) {
  const fam = sim.animals.filter((a) => a.k === k && !(a.grow >= 1 && failOn(sim.T) && endTick(sim, a) - (sim.tick - a.born) < TPD)), size = (p, q) => q.len - p.len || p.id - q.id, grown = fam.filter((a) => a.grow >= 1).sort(size), young = fam.filter((a) => a.grow < 1).sort(size);
  return [...grown.splice(0, 1), ...young.splice(0, 1), ...grown, ...young];
}
// (each on the next spot that has room for it: x, z from the island's middle; `down`: those already set down)
function setOn(sim, order, spots, down) {
  const w = sim.world, half = w.width / 2, got = [];
  const free = (a, x, y, h) => w.canWalk(x, y, a) && w.onMain(x, y, a.m) && !(w.obstacles && sim.T.trees > 0 && inObstacle(w.obstacles, sim.T, x, y, h, a.bodyS, a.bodyR, a.m)) && !(w.clearing && Math.hypot(x - w.clearing.x, y - w.clearing.y) < w.clearing.r + a.bodyS + a.bodyR + 0.1)
    && down.every((b) => Math.hypot(b.x - x, b.y - y) > a.bodyS + a.bodyR + b.bodyS + b.bodyR);
  const place = (a, [sx, sz, h]) => {
    for (let r = 0; r <= LOOK; r += 1) for (let i = 0, n = r ? 8 : 1; i < n; i++) { const x = sx + half + Math.cos(i / n * 2 * Math.PI) * r, y = sz + half + Math.sin(i / n * 2 * Math.PI) * r; if (!free(a, x, y, h)) continue;
      a.x = a.x0 = a.homeX = x; a.y = a.y0 = a.homeY = y; a.h = h; a.vx = a.vy = 0; a.cell = w.cellAt(x, y); a.bank = w.bank[a.cell]; down.push(a); got.push(a); return true; }
    return false; };
  let i = 0; for (const a of order) while (i < spots.length && !place(a, spots[i++])); return got;
}
export function setDownHerd(sim, first) {
  const k = SPECIES.findIndex((s) => s.id === first.kind); if (k < 0 || SPECIES[k].meat || !sim.world.island || !Array.isArray(first.spots)) return [];
  return setOn(sim, familyOf(sim, k), first.spots, []);
}

// A FEW MORE FAMILIES NEAR A PLACE ("a few more plant-eating families begin near the lab"), by the same rule: the run's OWN families of plant eaters, each a kind
// of its own, set down nearer as the run begins; no animal more or fewer, no dice, and from the first tick on they go where they like. `world.near`
//   { x, z, heading, not, families: [{ turn, from, to }, ...] }   x, z: the place (metres from the island's middle); heading: the way its door looks (0 along +z);
//     not: a kind that has its own spots (the herd at the door); each family: about this many degrees round from the door's way, between so many metres off
//   -> [{ kind, x, z, d, stays, animals }]
// WHICH kind goes WHERE is by what they live on: for each kind every piece of ground there is weighed, how much of its own food grows about it (against what is usual
// for it on this island), how far it is to water on foot, how open the ground is, how near the run's hunters begin (those that live by killing), and how near the other families are. The best
// of all is taken, then the best of what is left. A family that begins as near as that by the dice stays where it is, and counts as one of them.
export const NEAR = { aside: 35, patch: 2, water: [120, 450], hunters: [70, 260], apart: [70, 150], room: 0.6 };          // (degrees each side; cells round; metres)
export function setDownNear(sim, near, first = null) {
  const w = sim.world; if (!w.island || !near || !Array.isArray(near.families)) return [];
  const R = NEAR, half = w.width / 2, cx = near.x + half, cy = near.z + half, way = Math.atan2(Math.cos(near.heading), Math.sin(near.heading)), out = [], down = [], slots = near.families.map((f) => ({ ...f })), hunters = sim.animals.filter((a) => (SPECIES[a.k].eats.meat || 0) >= 0.8 && !a.flies), farthest = Math.max(0, ...slots.map((s) => s.to));
  if (first && first.length) down.push(...first);
  const turnOf = (x, y) => { let t = (Math.atan2(y - cy, x - cx) - way) / RAD; while (t > 180) t -= 360; while (t < -180) t += 360; return t; }, off = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  let kinds = SPECIES.map((sp, k) => ({ sp, k, order: eatsPlants(sp) && sp.id !== near.not ? familyOf(sim, k) : [] })).filter((q) => q.order.length >= 2);
  const middle = (A) => [A.reduce((s, a) => s + a.x, 0) / A.length, A.reduce((s, a) => s + a.y, 0) / A.length];
  for (const q of kinds) { const [x, y] = middle(q.order), d = Math.hypot(x - cx, y - cy); if (!slots.length || d > farthest) continue; const t = turnOf(x, y); slots.splice(slots.reduce((b, s, i) => (off(s.turn, t) < off(slots[b].turn, t) ? i : b), 0), 1); out.push({ kind: q.sp.id, x: x - half, z: y - half, d, stays: true, animals: q.order }); q.done = true; }
  kinds = kinds.filter((q) => !q.done); if (!slots.length || !kinds.length) return out;
  // (what a kind finds to eat about a cell, and what is usual for it)
  const food = (sp, c) => { let f = 0, n = 0; for (let j = -R.patch; j <= R.patch; j++) for (let i = -R.patch; i <= R.patch; i++) { const e = c + j * w.W + i; if (e < 0 || e >= w.N || w.type[e] !== 0) { n++; continue; } n++; f += (sp.eats.low || 0) * w.amt[0][e] + (sp.eats.shrub || 0) * w.amt[1][e] + (sp.eats.high || 0) * w.amt[2][e]; } return f / n; };
  const at = (c) => [(c % w.W + 0.5) * CELL, (Math.floor(c / w.W) + 0.5) * CELL], m = (q) => q.order[0].m;
  for (const q of kinds) { let f = 0, n = 0; for (let c = 0; c < w.N; c += 37) { const [x, y] = at(c); if (w.type[c] !== 0 || !w.canWalk(x, y, { m: m(q) })) continue; f += food(q.sp, c); n++; } q.usual = f / Math.max(1, n); }
  // (all of it that is the same whichever family comes first)
  const span = Math.ceil(farthest / CELL), c0 = w.cellAt(cx, cy), grounds = [];
  for (let j = -span; j <= span; j++) for (let i = -span; i <= span; i++) {
    const c = c0 + j * w.W + i; if (c < 0 || c >= w.N || w.type[c] !== 0) continue; const [x, y] = at(c), d = Math.hypot(x - cx, y - cy), t = turnOf(x, y), hunted = hunters.reduce((b, a) => Math.min(b, Math.hypot(a.x - x, a.y - y)), 1e9);
    const mine = slots.filter((s) => d >= s.from && d <= s.to && off(s.turn, t) <= R.aside); if (!mine.length) continue;
    for (const q of kinds) { const b = { m: m(q) }; if (!w.canWalk(x, y, b) || !w.onMain(x, y, b.m)) continue; const water = w.drinkD(x, y, b.m); if (!(water < 1e8)) continue; let open = 0; for (let a = 0; a < 8; a++) { const px = x + Math.cos(a * Math.PI / 4) * 22, py = y + Math.sin(a * Math.PI / 4) * 22; if (w.canWalk(px, py, b) && w.onMain(px, py, b.m)) open += 1 / 8; }
      if (open < R.room) continue; const v = Math.min(1.25, food(q.sp, c) / q.usual) * open * (1 - 0.8 * smooth(...R.water, water)) * (0.1 + 0.9 * smooth(...R.hunters, hunted)); for (const s of mine) grounds.push({ q, s, x, y, d, v }); }
  }
  while (slots.length && kinds.length) {
    let best = null, bv = 0; for (const g of grounds) { if (g.q.done || g.s.done) continue; let v = g.v; for (const o of out) v *= smooth(...R.apart, Math.hypot(o.x + half - g.x, o.z + half - g.y)); if (v > bv) { bv = v; best = g; } } if (!best) break;
    // (about its middle as seeds in a sunflower, a body's length and a half from one to the next, each facing its own way: numbers from where it is, no dice)
    const { q, s } = best, gap = 1.5 * q.order[0].len, spots = []; for (let i = 0; i < 3 * q.order.length + 8; i++) { const n = Math.sin(best.x * 12.9898 + best.y * 78.233 + i * 37.719) * 43758.5453, r = n - Math.floor(n), a = i * 2.39996 + r * 0.9, d = gap * Math.sqrt(i) * (0.9 + 0.25 * r); spots.push([best.x - half + Math.cos(a) * d, best.y - half + Math.sin(a) * d, ((r * 7) % 1) * 2 * Math.PI]); }
    const set = setOn(sim, q.order, spots, down); q.done = s.done = true; slots.splice(slots.indexOf(s), 1); if (set.length) out.push({ kind: q.sp.id, x: best.x - half, z: best.y - half, d: best.d, stays: false, animals: set });
  }
  return out;
}
