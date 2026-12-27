// WHICH WAY THE LAB'S DOOR LOOKS, and whether a place is a good one to begin in (Mathozoic Island: "Can it be random?"). Plain JavaScript, no
// three.js. NO PAGE LOADS THIS: it is how the places kept in clearing.js LANDING were found, each with its heading, and the test
// (tests/landing.test.mjs) finds them again. To find them after a change to the land, the plants or a rule: node labs/dino/tools/landings.mjs
//   findLandings(L)                    -> { kept: [{ x, z, y, heading, lacks, ... }], out: [{ x, z, why }] }: every place by clearing.js's rule (PLACE, WIDER), each with its
//                                      door's way by VIEW and its facts by START; one that fails says which test it failed
//   dress(L, place, plantsOf(L))       the place as it will be: its clearing cut, its plants standing, its ground as drawn
//   viewFrom(D, heading)               what is seen from the door that way: { hill, far, sky, open, walk, bank, seen }
//   doorWay(D)                         the best way round, and its view
//   startFacts(D)                      what there is near it: { rise, bank, wood, thin, trees: { [no thicker than]: how many }, boulder, bush, bushes, drink }
import { landingPlaces, LANDING, WIDER, inClearing, PLANT } from './clearing.js?v=2';
import { plantJungle, drawnHeight, TRUNK_SHARE } from './jungle.js?v=10';
import { WOOD } from './gather.js?v=5';
import { hiders, lightFrom, herdSpots, SIGHT } from './firstsight.js?v=4';

export const R = 12.5, OUT = 10;          // (the lab's round, and how far out from its middle the control room's door is: metres)
// THE VIEW FROM THE DOOR. The first place's was chosen by eye out of twelve ways ("half faced a dark hillside"); this is what that eye went by, and it picks
// the same way there. Looked for `every` degrees all round, over `aside` degrees to each side of straight ahead:
//   hill   degrees the ground within `close` metres stands over the eye's level, the middle of all that way: a dark hillside, if more than this
//   far    the same of all the land there is that way, so it does not look into the mountains with no sky over them
//   sky    the share of the low sky (2 to 22 degrees up) that is seen past land and leaves, at the least; no better once it is `skyFull`
//   open   the light left 16 m off, past the leaves: under this a wall of leaves stands a step away
//   walk   the share of the ground to 45 m before the door that is gentle and dry
//   bank   the tallest step in a metre's walk straight out of the door, metres
//   herd   how much of the first of the herd is seen (firstsight.js herdSpots, with all the undergrowth and with little), and of the third
export const VIEW = { every: 15, aside: 30, close: 150, hill: 4, far: 9, sky: 0.25, skyFull: 0.5, open: 0.6, walk: 0.8, bank: 0.5, herd: [0.75, 0.35] };
// A GOOD START, whichever way it looks. Metres are on foot, round what cannot be walked, from the lab's edge
//   thin    trees that give wood and are no thicker than `thinBy` across, within `near` (about a minute's walk): at least so many. The game's maker, 2026-12-25: "a
//           stone axe only cuts thin trees, and a thick one needs a better axe"; thinBy is what the game's stone axe goes through (mathozoic-island/src/rules.js cuts:
//           twice that number). If that is ever made thinner, look again: the woods of the high plateau have few thinner than this
//   boulder one that can be split (`size` across: rules.js stone), no further than this. THE HIGH PLATEAU HAS NONE (the nearest is 7 to 17 minutes' walk off): its places
//           pass every other test and are kept, but `lacks: 'boulder'`, and no new game lands there. Once stones lie on the ground they can: `lacks` goes
//   bush    a berry bush, no further than this;   bank   the ground beside the lab no more than this over its floor, or under it
export const START = { near: 90, thinBy: 0.7, thin: 10, boulder: 250, size: [1.2, 9], bush: 90, bank: 1.5 };
export const THICK = [0.4, 0.5, 0.6, 0.7];          // (the counts are given under each of these, metres across)

const DEG = Math.PI / 180;
// (the island's plants once, for every place: a clearing only leaves out those that would stand in it: jungle.js)
export const plantsOf = (L, round = LANDING) => ({ all: plantJungle(L, { step: 1, more: 1, round }), few: plantJungle(L, { step: 1, more: 0, round }) });
const FAR = 150, keep = (P, C) => Object.fromEntries(Object.entries(P).filter(([, a]) => a instanceof Float32Array).map(([k, a]) => { const o = []; for (let i = 0; i < a.length; i += 4) { const d = Math.hypot(a[i] - C.x, a[i + 2] - C.z); if (d >= C.r + PLANT && d < FAR) o.push(a[i], a[i + 1], a[i + 2], a[i + 3]); } return [k, o]; }));
export function dress(L, place, P = plantsOf(L)) {
  const C = { x: place.x, z: place.z, y: place.y, r: R }, K = Object.create(inClearing(L, C)), B = L.boulders || [], near = []; for (let i = 0; i < B.length; i += 5) if (Math.hypot(B[i] - C.x, B[i + 1] - C.z) < FAR) near.push(...B.subarray(i, i + 5)); K.boulders = near;
  let few = null; return { place, L, C, K, planted: keep(P.all, C), ground: drawnHeight(K, 1), get few() { return (few ||= keep(P.few, C)); } };
}
export const doorAt = (C, heading) => ({ x: C.x + Math.sin(heading) * OUT, z: C.z + Math.cos(heading) * OUT, y: C.y, heading });

// (the land first: with a hillside or no way to walk nothing else is looked at, unless `whole`)
export function viewFrom({ C, K, planted, ground }, heading, { herd = true, few = null, whole = true } = {}) {
  const V = VIEW, door = doorAt(C, heading), ey = C.y + SIGHT.eye, out = { heading, hill: 0, far: 0, sky: 0, open: 0, walk: 0, bank: 0, seen: [] }, none = () => -1e9, ways = []; let walks = 0, skies = 0, opens = 0;
  for (let a = -V.aside; a <= V.aside; a += 5) {
    const x = Math.sin(heading - a * DEG), z = Math.cos(heading - a * DEG); let up = 0, all = 0;
    for (let s = 6; s <= 900; s += s < 60 ? 2 : 8) { const e = Math.atan2(ground(door.x + x * s, door.z + z * s) - ey, s) / DEG; if (s <= V.close) up = Math.max(up, e); all = Math.max(all, e); } out.hill += up; out.far += all; ways.push([x, z, all]);
    if (Math.abs(a) <= 25) for (let s = 3.5; s <= 45; s += 2) { const c = K.cellAt(door.x + x * s, door.z + z * s); walks++; if (K.walk[c] && K.slope[c] <= 18 && K.kind[c] < 5) out.walk++; }
  }
  for (let s = 2.5, was = C.y; s <= 12; s++) { const g = ground(door.x + Math.sin(heading) * s, door.z + Math.cos(heading) * s); out.bank = Math.max(out.bank, Math.abs(g - was)); was = g; }
  out.hill /= ways.length; out.far /= ways.length; out.walk /= walks; if (!whole && wrongLand(out)) return out;
  const H = hiders({ L: K, planted, door, far: 110 });
  for (const [x, z, all] of ways) {
    const by = H.filter((p) => { const dx = p.x - door.x, dz = p.z - door.z; return dx * x + dz * z > -p.w && Math.abs(dx * z - dz * x) < p.w + 0.5; }), light = (e, d) => lightFrom(by, none, door.x, ey, door.z, door.x + x * d, ey + d * Math.tan(e * DEG), door.z + z * d);
    for (let e = 2; e <= 22; e += 4) { skies++; if (e > all) out.sky += light(e, 100); } for (const e of [-3, 1, 5]) { opens++; out.open += light(e, 16); }
  }
  out.sky /= skies; out.open /= opens; if (herd) out.seen = herdSpots({ L: K, planted, ground, door }).seen; if (few) out.seenFew = herdSpots({ L: K, planted: few, ground, door }).seen;
  return out;
}
const herdOk = (seen) => seen.length >= 6 && seen[0] >= VIEW.herd[0] && seen.filter((v) => v >= VIEW.herd[1]).length >= 3;
// what is wrong with a view, in a word, or ''
const wrongLand = (v) => (v.hill > VIEW.hill || v.far > VIEW.far ? 'a hillside' : v.walk < VIEW.walk ? 'ground that cannot be walked' : v.bank > VIEW.bank ? 'a bank' : '');
export const wrongWith = (v) => wrongLand(v) || (v.sky < VIEW.sky ? 'no sky' : v.open < VIEW.open ? 'leaves close by' : !herdOk(v.seen) || (v.seenFew && !herdOk(v.seenFew)) ? 'no herd in sight' : '');
// how good one is: the sky and the open ground first, then the herd, then nothing over it
export const worth = (v) => Math.min(1, v.sky / VIEW.skyFull) + v.open + 0.6 * v.walk + 0.8 * (v.seen[0] || 0) + 0.4 * (v.seen[1] || 0) - 0.08 * v.hill - 0.02 * v.far;
// (the herd, which takes longest to look for, only where the rest is good, the best of it first. any: one good way is enough to know)
export function doorWay(D, { any = false } = {}) {
  const ways = []; for (let a = 0; a < 360; a += VIEW.every) { const v = viewFrom(D, a * DEG, { herd: false, whole: false }); v.seen = [1, 1, 1, 1, 1, 1]; v.why = wrongWith(v); v.seen = []; ways.push(v); }
  for (const v of ways.filter((v) => !v.why).sort((a, b) => worth(b) - worth(a))) { Object.assign(v, viewFrom(D, v.heading, { few: D.few })); v.why = wrongWith(v); if (any && !v.why) break; }
  const good = ways.filter((v) => !v.why && v.seen.length).sort((a, b) => worth(b) - worth(a)); return { best: good[0] || null, ways, good: good.length };
}

// how far each square of the land is on foot from a place, to `most` metres (eight ways, round lakes, water over the waist and steep ground)
const WAIST = 0.9;
export function onFoot(L, C, most) {
  const n = L.n, c = L.cell, far = new Map(), from = L.cellAt(C.x, C.z), Q = [[0, from]]; far.set(from, 0);
  while (Q.length) { let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[b][0]) b = i; const [d, k] = Q[b]; Q[b] = Q[Q.length - 1]; Q.pop(); if (d > far.get(k)) continue; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const q = k + v * n + u, e = d + c * Math.hypot(u, v); if (e <= most && L.walk[q] && !(L.water[q] - L.height[q] > WAIST) && e < (far.get(q) ?? 1e9)) { far.set(q, e); Q.push([e, q]); } } }
  // (a thing beside a square one can stand on is as near as that square)
  return (x, z) => { const k = L.cellAt(x, z); let best = 1e9; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const d = far.get(k + v * n + u); if (d !== undefined && d < best) best = d; } return Math.max(0, best - C.r); };
}
export function startFacts({ L, place, C, K, planted }) {
  const S = START, foot = onFoot(L, C, S.boulder + C.r), by = THICK.map(() => 0), f = { rise: place.rise, drink: place.drink, bank: 0, thin: 0, wood: 0, boulder: 1e9, bush: 1e9, bushes: 0 };
  for (let a = 0; a < 360; a += 5) { const h = K.heightAt(C.x + Math.sin(a * DEG) * (R + 4.2), C.z + Math.cos(a * DEG) * (R + 4.2)) - C.y; if (Math.abs(h) > Math.abs(f.bank)) f.bank = h; }
  for (const k of WOOD) { const P = planted[k] || []; for (let i = 0; i < P.length; i += 4) { if (foot(P[i], P[i + 2]) > S.near) continue; const across = 2 * TRUNK_SHARE[k] * P[i + 3]; f.wood++; THICK.forEach((t, j) => { if (across <= t) by[j]++; }); if (across <= S.thinBy) f.thin++; } }
  const B = L.boulders || []; for (let i = 0; i < B.length; i += 5) if (B[i + 3] >= S.size[0] && B[i + 3] <= S.size[1] && Math.hypot(B[i] - C.x, B[i + 1] - C.z) > R + 1.5) f.boulder = Math.min(f.boulder, foot(B[i], B[i + 1]));
  const Y = planted.berry || []; for (let i = 0; i < Y.length; i += 4) { const d = foot(Y[i], Y[i + 2]); f.bush = Math.min(f.bush, d); if (d <= S.bush) f.bushes++; }
  f.trees = Object.fromEntries(THICK.map((t, j) => [t, by[j]])); return f;
}
export const missing = (f, berries = true) => (Math.abs(f.bank) > START.bank ? 'a bank beside the lab' : f.thin < START.thin ? 'too few thin trees' : f.boulder > START.boulder ? 'no boulder near' : berries && f.bush > START.bush ? 'no berries near' : '');

// EVERY PLACE THAT IS FIT, with its door's way, best first: today's three at the head as they are, then those with everything, then those that lack only a
// boulder. `first`: the first place's way, chosen by eye and kept. (Berries are laid round the places once they are known, so they are looked for last, and the
// door's way with them there)
export function findLandings(L, { first = null, said = () => {} } = {}) {
  const P = plantsOf(L, []), out = [], look = (p, plants, berries, i = -1, all = false) => {
    const D = dress(L, p, plants), facts = startFacts(D), lacks = facts.boulder > START.boulder ? 'boulder' : null, short = missing({ ...facts, boulder: 0 }, berries); if (short || (all && lacks)) return { ...p, facts, lacks, why: short, door: !short };
    const way = doorWay(D, { any: !berries }), v = i === 0 && first != null ? viewFrom(D, first, { few: D.few }) : way.best; if (v) v.why = wrongWith(v); return { ...p, facts, lacks, way, view: v, heading: v ? +v.heading.toFixed(2) : 0, why: !v ? 'the door: ' + commonest(way.ways.map((w) => w.why)) : v.why }; };
  // (all: asked for a place that lacks nothing; one that lacks a boulder has its door looked at later, if it is wanted without)
  const seen = new Map(), ok = (all) => (p) => { const k = p.x + ',' + p.z; let q = seen.get(k); if (!q || (q.door && !all)) { seen.set(k, q = look(p, P, false, -1, all)); said(q); if (q.why) out.push(q); } return !q.why && (all ? !q.lacks : true); };
  const three = landingPlaces(L), whole = landingPlaces(L, { many: 99, rule: WIDER, beside: three, ok: ok(true) }), rest = landingPlaces(L, { many: 99, rule: WIDER, beside: [...three, ...whole], ok: ok(false) }); let kept = [...three, ...whole, ...rest], last = -1;
  while (kept.length !== last) { last = kept.length; const plants = plantsOf(L, kept); kept = kept.map((p, i) => look(p, plants, true, i)); for (const q of kept) if (q.why) out.push(q); kept = kept.filter((q) => !q.why); }
  return { kept, out };
}
const commonest = (list) => { const n = {}; for (const w of list) n[w] = (n[w] || 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]; };
