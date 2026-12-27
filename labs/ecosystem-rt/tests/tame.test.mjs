// Feeding a plant eater until it trusts you (tame.js, tamerules.js): with nobody offering food a run is the very same run; each feeding moves its trust, by each of the three ways; a full animal is
// not bought; what it eats is eaten in the simulation; a run at it, or a hunter's bite, costs trust; food put down waits for people to step back; a tame one goes with you, stays, or keeps about a place;
// it is found again when the game is opened again; and it does not die of hunger or thirst.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../island.js?v=34'; import { makeSim } from '../sim.js?v=39'; import { SPECIES } from '../species.js?v=36'; import { TPD, TICK } from '../world.js?v=35'; import { REST, FLEE, IDLE } from '../animals.js?v=37';
import { tellFolk, folkNow, keepFolk, whyNot, wantsOf, dayOf, berryFood, feedsOf, gainOf, apartOf, TAME } from '../tame.js?v=1'; import { LANDING } from '../../dino/clearing.js?v=2'; import { wake } from '../behaviour.js?v=37';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../lands', import.meta.url))), H = L.world / 2, C = LANDING[0], clearing = { x: C.x, z: C.z, r: 12.5 }, SEE = TPD / 12;
const begin = (seed = 1, more = {}, at = SEE) => { const s = makeSim({ seed, world: { clearing, ...more } }, { land: L }); s.runTo(s.tick + Math.round(at)); return s; };
const K = (id) => SPECIES.findIndex((s) => s.id === id), one = (sim, kind, ok = () => true) => sim.animals.filter((a) => a.k === K(kind) && a.grow >= 1 && !whyNot(a) && ok(a)).sort((p, q) => p.id - q.id)[0];
// (the herd the game sets down by its door, firstherd.js: the nearest of it to the lab)
const HERD = { kind: 'horned', spots: [[30, 0], [40, 16], [40, -16], [55, 6], [55, -8], [66, 20], [66, -20], [80, 0], [80, 12]].map(([a, b], i) => [C.x + Math.sin(2.07) * a - Math.cos(2.07) * b, C.z + Math.cos(2.07) * a + Math.sin(2.07) * b, i]) };
const byLab = (sim, kind) => sim.animals.filter((a) => a.k === K(kind) && a.grow >= 1 && !whyNot(a)).sort((p, q) => Math.hypot(p.x - H - C.x, p.y - H - C.z) - Math.hypot(q.x - H - C.x, q.y - H - C.z))[0];
const sum = (sim) => { let h = 2166136261; for (const x of sim.pack()) { const v = Math.fround(x) * 1000 | 0; h = Math.imul(h ^ v, 16777619) >>> 0; } return h + ':' + sim.animals.length + ':' + sim.rng.next(); };
// (someone who stands before it, `off` metres from its nose, and holds out one handful after another; each: what they do each half second)
function feed(sim, a, { secs = 60, off = 6, kind = 'hand', v = 0, more = true, each = null, way = null } = {}) {
  const h = a.h, p = { x: a.x + Math.cos(h) * (a.len / 2 + off), y: a.y + Math.sin(h) * (a.len / 2 + off), v }, w = Math.atan2(a.y - p.y, a.x - p.x), hx = p.x + Math.cos(w) * 0.6, hy = p.y + Math.sin(w) * 0.6, log = [], N = TAME.mouthful; let seen = sim.folk ? sim.folk.n : 0;
  const tell = () => tellFolk(sim, { people: [[p.x, p.y, p.v]] }); tellFolk(sim, { ...(way ? { way } : {}), people: [[p.x, p.y, p.v]], food: { id: 'h', kind, x: hx, y: hy, n: N, forId: a.id, ...(kind === 'hand' ? { wx: Math.cos(w), wy: Math.sin(w) } : {}) } });
  for (let i = 0; i < secs / TICK && a.alive; i++) { if (each) { if (each(p, i * TICK, a) === false) break; tell(); } sim.runTo(sim.tick + 1); for (const e of sim.folk.log) if (e.n > seen) { seen = e.n; if (e.id === a.id) log.push(e); } const f = sim.folk.foods.get('h'); if (more && f && f.n <= 0) tellFolk(sim, { food: { id: 'h', n: N } }); }
  tellFolk(sim, { gone: 'h' }); return { log, p, of: (w2) => log.filter((e) => e.what === w2) };
}

test('with nothing tamed and nobody offering food a run is the same run, number for number: told of people, even of people running about, or not', () => {
  for (const seed of [1, 2, 3]) {
    const A = begin(seed), B = begin(seed); for (let t = 0; t < 40; t++) { const a = B.animals[(t * 7) % B.animals.length]; tellFolk(B, { people: [[a.x + 3, a.y, 5], [C.x + H, C.z + H, 1]], way: 'size' }); folkNow(B); const to = A.tick + 97; A.runTo(to); B.runTo(to); }
    A.runTo(A.tick + 2 * TPD); B.runTo(B.tick + 2 * TPD); assert.equal(sum(B), sum(A), 'start ' + seed); assert.ok(B.animals.every((a) => a.tm === null));
  }
});
test('who can be offered food, and why not', () => {
  const sim = begin(), of = (id, n = 0) => sim.animals.filter((a) => a.k === K(id))[n]; assert.equal(whyNot(of('tyrant')), 'meat'); assert.equal(whyNot(of('raptor')), 'meat'); const fly = sim.animals.find((a) => a.flies); if (fly) assert.equal(whyNot(fly), 'flies'); assert.equal(whyNot(of('mammal')), 'other');
  const a = one(sim, 'horned'); assert.equal(whyNot(a), ''); const s = a.state; a.state = REST; assert.equal(whyNot(a), 'asleep'); a.state = FLEE; assert.equal(whyNot(a), 'afraid'); a.state = s; const e = a.energy; a.energy = 0.99 * a.eMax; assert.equal(whyNot(a), 'full'); assert.equal(wantsOf(a), 0); a.energy = e; assert.ok(wantsOf(a) > 100 && dayOf(a) > 40, wantsOf(a) + ' ' + dayOf(a));
});
test('five handfuls, one after another, and a Triceratops trusts you; what it ate of yours is in its reserves', () => {
  const sim = begin(), a = one(sim, 'horned'), e0 = a.energy, t0 = sim.tick, r = feed(sim, a, { secs: 90, each: () => !(a.tm && a.tm.tame) }); const ate = r.of('ate'); assert.ok(a.tm.tame && a.tm.trust === 1, JSON.stringify(r.log.map((q) => q.what))); assert.equal(ate.length, 5); assert.equal(a.tm.ate, 30); assert.equal(r.of('tame').length, 1);
  const T = r.of('trust').map((q) => +q.trust.toFixed(2)); assert.deepEqual(T, [0.2, 0.4, 0.6, 0.8]); assert.ok(r.of('eat')[0].tick - t0 < 40 / TICK, 'it is long in coming');
  const got = a.energy - e0, want = 30 * berryFood(a), burnt = a.restSec * (sim.tick - t0) * TICK; assert.ok(Math.abs(got - (want - burnt)) < want * 0.35 + burnt, `${got} against ${want}`);
  // (its mouth's reach from the hand, never nearer: it does not walk over you)
  assert.ok(Math.hypot(a.x - r.p.x, a.y - r.p.y) > a.len * TAME.mouth);
});
test('how long it takes: on so many days, one feeding a day; or more feedings the bigger it is', () => {
  const sim = begin(), a = one(sim, 'horned'), r = feed(sim, a, { secs: 60, way: 'days' }); assert.ok(r.of('ate').length >= 3); assert.ok(Math.abs(a.tm.trust - 1 / 3) < 1e-9, 'more than one feeding counted today: ' + a.tm.trust);
  for (const k of [1, 2]) { a.tm.day--; const h = a.tm.trust; let guard = 0; while (whyNot(a) && guard++ < 200) sim.runTo(sim.tick + 40); feed(sim, a, { secs: 60 }); assert.ok(a.tm.trust > h, 'the next day'); } assert.ok(a.tm.tame);
  const big = one(sim, 'longneck') || sim.animals.find((q) => q.k === K('longneck') && q.grow >= 1), small = sim.animals.find((q) => q.k === K('runner') && q.grow >= 1); assert.ok(feedsOf(big, 'size') > 2 * feedsOf(small, 'size'), feedsOf(big, 'size') + ' ' + feedsOf(small, 'size')); assert.ok(feedsOf(big, 'size') <= TAME.ways.size.most);
});
test('a full animal is not bought with food it does not want; one nearly full takes only what it wants', () => {
  const sim = begin(), a = one(sim, 'horned'); a.energy = 0.99 * a.eMax; const r = feed(sim, a, { secs: 20 }); assert.equal(r.of('ate').length, 0); assert.ok(a.tm === null || a.tm.trust === 0);
  a.energy = TAME.full * a.eMax - 2.5 * berryFood(a); const q = feed(sim, a, { secs: 60, each: () => { if (!a.tm || !a.tm.feeds) a.energy = Math.min(a.energy, TAME.full * a.eMax - 2.5 * berryFood(a)); } }); assert.ok(q.of('ate').length >= 1); const n = q.of('ate')[0].berries; assert.ok(n >= 1 && n < 6, String(n)); assert.ok(a.tm.trust < 0.2 && a.tm.trust > 0);
});
test('someone who runs at it startles it and loses trust, never below nothing; walking up does not; a tame one minds neither', () => {
  const sim = begin(), a = one(sim, 'horned'), r = feed(sim, a, { secs: 30 }); const had = a.tm.trust; assert.ok(had > 0); let far = 0; const q = feed(sim, a, { secs: 12, more: false, each: (p, t) => { p.v = t > 3 && t < 5 ? 4.6 : 0; far = Math.max(far, Math.hypot(a.x - p.x, a.y - p.y)); } }); assert.equal(q.of('startled').length, 1, 'once'); assert.ok(a.tm.trust < had + 0.2 && a.tm.trust >= 0, a.tm.trust + ' ' + had); assert.ok(far > a.len / 2 + 6, 'it did not make off: ' + far);
  const S2 = begin(2), c = one(S2, 'horned'), w = feed(S2, c, { secs: 40, each: (p) => { p.v = 1.6; } }); assert.equal(w.of('startled').length, 0); assert.ok(w.of('ate').length >= 1); c.tm.trust = 1; c.tm.tame = true; const z = feed(S2, c, { secs: 20, each: (p) => { p.v = 5; } }); assert.equal(z.of('startled').length, 0); assert.equal(c.tm.trust, 1);
});
test('hurt by a hunter with you beside it, before it trusts you, it trusts you less; what hunts it comes before any food', () => {
  const sim = begin(), a = one(sim, 'horned'); feed(sim, a, { secs: 45 }); const had = a.tm.trust; assert.ok(had >= 0.2); a.hitAt = sim.tick; wake(sim, a); sim.runTo(sim.tick + 40); assert.ok(Math.abs(a.tm.trust - (had - TAME.hurt.lose)) < 1e-9 || a.tm.trust === 0, a.tm.trust + ' ' + had);
  a.state = FLEE; a.threat = sim.animals.find((q) => q.k === K('tyrant')); a.thinkAt = sim.tick + 40; a.tm.on = true; a.tm.ph = 'come'; wake(sim, a); sim.runTo(sim.tick + 2); assert.equal(a.tm.on, false); assert.notEqual(a.tm.ph, 'come');
});
test('food put down: it waits till you have stepped back, and the more it trusts you the nearer you may be', () => {
  const sim = begin(), a = one(sim, 'horned'), r = feed(sim, a, { secs: 80, kind: 'heap', off: 7, each: (p, t) => { if (t > 20 && t < 32) { p.x += Math.cos(a.h) * 0.6; p.y += Math.sin(a.h) * 0.6; } } }); const first = r.of('ate')[0]; assert.ok(first, 'it never came'); assert.ok(r.of('eat')[0].tick > r.log[0].tick && (first.tick - r.log[0].tick) >= 0);
  const f = { kind: 'heap' }; assert.ok(apartOf({ trust: 0 }, f) > 6 && apartOf({ trust: 0.5 }, f) < apartOf({ trust: 0.2 }, f) && apartOf({ trust: 1 }, f) < 2); assert.equal(apartOf({ trust: 0 }, { kind: 'hand' }), 0);
});
test('food where one side of it cannot be stood on: it comes from another; a hand held out from inside the lab\'s own ground: it says there is no way', () => {
  for (const [out, off] of [[0.5, 0.9], [0.5, 0], [2, 0], [4, 0]]) {
    const sim = begin(1, { first: HERD }), a = byLab(sim, 'horned'), W = sim.world, edge = clearing.r + out, to = Math.atan2(a.y - H - C.z, a.x - H - C.x) + off, fx = C.x + H + Math.cos(to) * edge, fy = C.z + H + Math.sin(to) * edge; tellFolk(sim, { people: [], food: { id: 'f', kind: 'heap', x: fx, y: fy, n: 6, forId: a.id } }); let ate = false;
    for (let i = 0; i < 400 && !ate; i++) { sim.runTo(sim.tick + 1); ate = sim.folk.log.some((e) => e.what === 'ate'); assert.ok(W.canWalk(a.x, a.y, a)); assert.ok(Math.hypot(a.x - H - C.x, a.y - H - C.z) > clearing.r, 'on the lab\'s ground'); } assert.ok(ate, `it never got to it, ${out} m from the lab's ground: ` + sim.folk.log.map((e) => e.what));
  }
  const S2 = begin(1, { first: HERD }), b = byLab(S2, 'horned'), w = Math.atan2(b.y - H - C.z, b.x - H - C.x), px = C.x + H + Math.cos(w) * 5, py = C.z + H + Math.sin(w) * 5; tellFolk(S2, { people: [[px, py, 0]], food: { id: 'h', kind: 'hand', x: px, y: py, n: 6, forId: b.id, wx: Math.cos(w), wy: Math.sin(w) } }); for (let i = 0; i < 60; i++) S2.runTo(S2.tick + 1); assert.ok(S2.folk.log.some((e) => e.what === 'no way'));
});
test('a tame one: goes with you over open ground, stays where it is asked to, keeps about a place; thirsty it goes to drink by itself, and it does not die of thirst or hunger', () => {
  const sim = begin(), a = one(sim, 'horned'); feed(sim, a, { secs: 75 }); assert.ok(a.tm.tame); const p = { x: a.x + Math.cos(a.h) * 8, y: a.y + Math.sin(a.h) * 8 }, go = (vx, vy, secs) => { let far = 0; for (let i = 0; i < secs * 2; i++) { const nx = p.x + vx / 2, ny = p.y + vy / 2; if (sim.world.canWalk(nx, ny, a)) { p.x = nx; p.y = ny; } tellFolk(sim, { people: [[p.x, p.y, Math.hypot(vx, vy)]] }); sim.runTo(sim.tick + 1); a.water = Math.max(a.water, 0.8); far = Math.max(far, Math.hypot(a.x - p.x, a.y - p.y)); } return far; };
  tellFolk(sim, { order: { id: a.id, what: 'follow' } }); const from = [a.x, a.y]; go(1.0, 0.4, 60); go(0, 0, 40); const d = Math.hypot(a.x - p.x, a.y - p.y); assert.ok(d < a.len / 2 + 14, 'it is ' + d.toFixed(0) + ' m from you'); assert.ok(Math.hypot(a.x - from[0], a.y - from[1]) > 15, 'it did not come along'); assert.ok(d > a.len * 0.3, 'it stands on you');
  tellFolk(sim, { order: { id: a.id, what: 'stay' } }); const at = [a.x, a.y]; go(1.4, 0, 100); assert.ok(Math.hypot(a.x - at[0], a.y - at[1]) < TAME.stay.r + 6, 'it did not stay: ' + Math.hypot(a.x - at[0], a.y - at[1]));
  tellFolk(sim, { order: { id: a.id, what: 'home', x: at[0] + 12, y: at[1], r: 20 } }); go(1.4, 0, 60); for (let i = 0; i < 1200; i++) { sim.runTo(sim.tick + 4); a.water = Math.max(a.water, 0.8); a.energy = Math.max(a.energy, 0.7 * a.eMax); if (a.tm.need || whyNot(a) === 'afraid') continue; } assert.ok(Math.hypot(a.x - at[0] - 12, a.y - at[1]) < 60, 'it did not keep about the place');
  a.water = 0; a.energy = 0; a.health = Math.max(a.health, 0.5); const h0 = a.health; for (let i = 0; i < 200; i++) { sim.runTo(sim.tick + 8); a.water = 0; a.energy = 0; } assert.ok(a.alive && a.health > h0 - 0.2, 'health ' + a.health); assert.ok(a.tm.need, 'it says nothing of what it needs');
});
test('you go into the lab: a tame one that goes with you waits at the edge of its ground, looking your way, and comes on when you come out; one that keeps about the lab gets there and is not for ever trying to go in', () => {
  const sim = begin(1, { first: HERD }), a = byLab(sim, 'horned'), full = () => { a.water = Math.max(a.water, 0.8); a.energy = Math.max(a.energy, 0.7 * a.eMax); }; feed(sim, a, { secs: 75 }); assert.ok(a.tm.tame); tellFolk(sim, { order: { id: a.id, what: 'follow' } }); const tell = (x, z, v = 0) => tellFolk(sim, { people: [[x + H, z + H, v]] }), run = (x, z, secs) => { for (let i = 0; i < secs * 2; i++) { tell(x, z); full(); sim.runTo(sim.tick + 1); } }, off = () => Math.hypot(a.x - H - C.x, a.y - H - C.z);
  run(C.x, C.z, 70); const d = off(), at = [a.x, a.y]; assert.ok(d > clearing.r && d < clearing.r + a.len, 'it waits ' + d.toFixed(1) + ' m from the lab\'s middle'); run(C.x, C.z, 20); assert.ok(Math.hypot(a.x - at[0], a.y - at[1]) < 1.5, 'it does not stand still'); const w = Math.abs(Math.atan2(Math.sin(Math.atan2(C.z + H - a.y, C.x + H - a.x) - a.h), Math.cos(Math.atan2(C.z + H - a.y, C.x + H - a.x) - a.h))); assert.ok(w < 0.5, 'it looks elsewhere: ' + w);
  tellFolk(sim, { order: { id: a.id, what: 'home', x: C.x + H, y: C.z + H } }); let on = 0; for (let i = 0; i < 2400; i++) { full(); sim.runTo(sim.tick + 1); if (a.tm.ph === 'home') on++; } assert.ok(off() < 60, 'it is ' + off().toFixed(0) + ' m from the lab'); assert.ok(on < 1200, 'on its way home ' + on + ' of 2400 steps');
});
test('two people: it goes with the one it was told to go with, not with the nearer one; while that one is away it is at its own life', () => {
  const sim = begin(), a = one(sim, 'horned'); feed(sim, a, { secs: 75 }); assert.ok(a.tm.tame); const x0 = a.x, y0 = a.y, me = { x: a.x + Math.cos(a.h) * 7, y: a.y + Math.sin(a.h) * 7 }, him = [me.x + 1, me.y, 0]; tellFolk(sim, { order: { id: a.id, what: 'follow', who: 0 } });
  for (let i = 0; i < 120; i++) { if (sim.world.canWalk(me.x + 0.5, me.y + 0.2, a)) { me.x += 0.5; me.y += 0.2; } tellFolk(sim, { people: [[me.x, me.y, 1.1], him] }); a.water = Math.max(a.water, 0.8); sim.runTo(sim.tick + 1); } assert.ok(Math.hypot(a.x - x0, a.y - y0) > 12, 'it stayed with the other one'); assert.equal(keepFolk(sim)[0].who, 0);
  for (let i = 0; i < 40; i++) { tellFolk(sim, { people: [null, him] }); sim.runTo(sim.tick + 1); } assert.notEqual(a.tm.ph, 'follow'); folkNow(sim);
});
test('kept and opened again: the same animal, by its number and its genes, where it was and as it was; one born since is made again; an old save has none', () => {
  const sim = begin(), a = one(sim, 'horned'), kid = one(sim, 'runner'); feed(sim, a, { secs: 75 }); folkNow(sim); tellFolk(sim, { order: { id: a.id, what: 'home', x: C.x + H, y: C.z + H } }); assert.equal(folkNow(sim).keep?.[0].order, 'home', 'an order is kept at once'); feed(sim, kid, { secs: 40 }); assert.ok(kid.tm && kid.tm.trust > 0); sim.runTo(sim.tick + 600); const kept = JSON.parse(JSON.stringify(keepFolk(sim))); assert.equal(kept.length, 2); assert.ok(JSON.stringify(kept).length < 4000);
  // (as if the runner had been born in that run: a number nobody begins with)
  kept[1].id = 99999; const B = begin(1, { tame: kept }, 0), b = B.animals.find((q) => q.id === a.id), c = B.animals.find((q) => q.tm && q !== b); assert.ok(b.tm.tame && b.tm.trust === 1 && b.tm.order === 'home'); assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < 8); assert.ok(Math.abs(b.energy / b.eMax - a.energy / a.eMax) < 0.01 && Math.abs(b.water - a.water) < 0.01); assert.equal(b.sex, a.sex); assert.equal(b.form, a.form);
  assert.ok(c && c.k === kid.k && c.sex === kid.sex && Math.abs(c.adult - kid.adult) < kid.adult * 0.02 && Math.abs(c.tm.trust - kid.tm.trust) < 0.002, 'made again'); B.runTo(B.tick + 2 * TPD); assert.ok(b.alive); assert.equal(sum(begin(1, { tame: null })), sum(begin(1)), 'a save with none'); assert.equal(begin(1, { tame: [] }).folk, null);
});
test('the same words at the same times make the same run', () => { const go = () => { const s = begin(4), a = one(s, 'horned'); feed(s, a, { secs: 60 }); s.runTo(s.tick + 2000); return sum(s); }; assert.equal(go(), go()); });
test('each number has its one place, and what a feeding is worth adds up to all of its trust', () => { const a = { m: 5000 }; for (const way of Object.keys(TAME.ways)) { let t = 0, n = 0; const m = { way, day: -1 }; while (t < 0.999 && n < 50) { t += gainOf(a, m, n); m.day = n; n++; } assert.equal(n, feedsOf(a, way), way); } assert.equal(gainOf(a, { way: 'days', day: 3 }, 3), 0); });
