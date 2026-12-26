// a herd set down where a page asks as a run begins (firstherd.js, world.first): the run's own animals, nothing else moved, no dice drawn
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../island.js?v=34'; import { makeSim } from '../sim.js?v=37'; import { SPECIES } from '../species.js?v=36'; import { pack, STRIDE, endTick } from '../animals.js?v=36'; import { inObstacle } from '../physics.js?v=35'; import { TPD } from '../world.js?v=35';
import { setDownHerd, LOOK } from '../firstherd.js?v=3'; import { LANDING } from '../../dino/clearing.js?v=1';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../lands', import.meta.url))), W = L.world / 2, C = { ...LANDING[0], r: 12.5 };
const spots = [[30, 0], [40, 16], [40, -16], [55, 6], [55, -8], [66, 20], [66, -20], [80, 0], [80, 12]].map(([a, b], i) => [C.x + Math.sin(2.07) * a - Math.cos(2.07) * b, C.z + Math.cos(2.07) * a + Math.sin(2.07) * b, i]);
const begin = (seed, first) => makeSim({ seed, world: { clearing: { x: C.x, z: C.z, r: C.r }, ...(first ? { first } : {}) } }, { land: L });
const line = (a) => [a.id, a.k, a.x, a.y, a.h, a.len, a.grow, a.sex, a.born, a.energy].join();
test('the family of that kind stands on the spots, the biggest first and a young one next; every other animal is where it was; no dice are drawn', () => {
  let left = 0;
  for (const seed of [1, 2, 3]) for (const kind of ['plateback', 'horned', 'longneck', 'duckbill']) {
    const a = begin(seed), b = begin(seed, { kind, spots }), k = SPECIES.findIndex((s) => s.id === kind), all = b.animals.filter((q) => q.k === k), dying = all.filter((q) => q.grow >= 1 && endTick(b, q) - (b.tick - q.born) < TPD), fam = all.filter((q) => !dying.includes(q)), on = (q, i) => Math.hypot(q.x - W - spots[i][0], q.y - W - spots[i][1]);
    assert.equal(a.animals.length, b.animals.length); assert.deepEqual(a.animals.filter((q) => q.k !== k).map(line), b.animals.filter((q) => q.k !== k).map(line)); assert.deepEqual(a.sea.animals.map(line), b.sea.animals.map(line));
    assert.equal(a.rng.next(), b.rng.next(), 'a die was drawn');
    const big = fam.filter((q) => q.grow >= 1).sort((p, q) => q.len - p.len)[0], young = fam.filter((q) => q.grow < 1).sort((p, q) => q.len - p.len)[0]; assert.ok(fam.length >= 3); left += dying.length;
    // (one whose time is up before the next sunrise is not set down: it is where the dice put it)
    for (const q of dying) assert.equal(line(q), line(a.animals.find((o) => o.id === q.id)));
    const first = fam.map((q) => Math.min(...spots.map((s, i) => on(q, i)))); assert.ok(first.every((d) => d <= LOOK + 0.01), `${kind} ${seed}: ${first.map((d) => d.toFixed(1))}`);
    const at = (q) => { let i = 0; for (let j = 1; j < spots.length; j++) if (on(q, j) < on(q, i)) i = j; return i; }; assert.ok(fam.every((q) => q === big || at(q) > at(big))); if (young) assert.ok(fam.every((q) => q === big || q === young || at(q) > at(young)));
    for (const q of fam) { assert.ok(b.world.canWalk(q.x, q.y, q)); assert.ok(!inObstacle(b.world.obstacles, b.T, q.x, q.y, q.h, q.bodyS, q.bodyR, q.m), 'in a trunk'); assert.equal(q.cell, b.world.cellAt(q.x, q.y)); for (const o of fam) if (o !== q) assert.ok(Math.hypot(o.x - q.x, o.y - q.y) > 3); }
  }
  assert.ok(left > 0, 'no start here has a dying one: that rule went untried');
});
test('a hunter is never set down, nor a kind nobody knows; asked for nothing, nothing is any different', () => {
  const a = begin(4), was = a.animals.map(line); for (const kind of ['tyrant', 'raptor', 'fisher', 'flyer', 'dragon']) assert.deepEqual(setDownHerd(a, { kind, spots }), []); assert.deepEqual(setDownHerd(a, { kind: 'horned' }), []); assert.deepEqual(a.animals.map(line), was);
});
test('from then on they are animals like any other: the same run every time, they feed, and the days take them elsewhere', () => {
  const go = (t) => { const s = begin(1, { kind: 'plateback', spots }); s.runTo(t); const b = new Float32Array((s.animals.length + s.sea.animals.length) * STRIDE); pack(s, b); return [s, b]; }, [s, A] = go(3600), [, B] = go(3600); assert.deepEqual(A, B);
  const k = SPECIES.findIndex((q) => q.id === 'plateback'), fam = s.animals.filter((q) => q.k === k); assert.ok(fam.length >= 3 && fam.every((q) => q.energy > 0.3 * q.eMax)); s.runTo(3600 * 6);
  assert.ok(s.animals.filter((q) => q.k === k).some((q) => spots.every((p) => Math.hypot(q.x - W - p[0], q.y - W - p[1]) > 40)), 'they stand where they were set down for days');
});

// ---- a few more families near a place (world.near) ----
import { setDownNear, eatsPlants, NEAR } from '../firstherd.js?v=3'; import { nearOf, AROUND, FIRST } from '../../dino/firstsight.js?v=2';
const place = (C) => ({ x: C.x, z: C.z, r: 12.5 }), start = (seed, C, near) => makeSim({ seed, world: { clearing: place(C), ...(near ? { near } : {}) } }, { land: L }), PLACES = LANDING.map((C, i) => [i, C]);
test('a few families near: at every landing place, plant eaters only, each of another kind, not the door\'s, on their own food and water; nobody more or fewer, nobody else moved, no dice', () => {
  for (const [i, C] of PLACES) { const a = start(1, C), b = start(1, C), G = setDownNear(b, nearOf(C)), ids = new Set(G.filter((g) => !g.stays).flatMap((g) => g.animals.map((q) => q.id))), most = Math.max(...AROUND.map((f) => f.to));
    assert.ok(G.length >= 2 && G.length <= AROUND.length, `place ${i}: ${G.length} families`); assert.equal(new Set(G.map((g) => g.kind)).size, G.length); assert.equal(a.animals.length, b.animals.length); assert.equal(a.rng.next(), b.rng.next(), 'a die was drawn');
    assert.deepEqual(a.animals.filter((q) => !ids.has(q.id)).map(line), b.animals.filter((q) => !ids.has(q.id)).map(line));
    // (the very same animals, only elsewhere)
    const same = (q) => [q.id, q.k, q.len, q.grow, q.sex, q.born, q.energy].join(); assert.deepEqual(a.animals.map(same), b.animals.map(same));
    for (const g of G) { const sp = SPECIES.find((s) => s.id === g.kind); assert.ok(eatsPlants(sp) && g.kind !== FIRST.kind); assert.ok(g.d <= most); if (g.stays) continue; assert.ok(g.d >= Math.min(...AROUND.map((f) => f.from))); assert.equal(g.animals.length >= 2, true);
      for (const q of g.animals) { assert.ok(b.world.canWalk(q.x, q.y, q) && b.world.onMain(q.x, q.y, q.m)); assert.ok(!inObstacle(b.world.obstacles, b.T, q.x, q.y, q.h, q.bodyS, q.bodyR, q.m)); assert.ok(b.world.drinkD(q.x, q.y, q.m) < 900, `${g.kind} ${b.world.drinkD(q.x, q.y, q.m)} m from water`); assert.ok(Math.hypot(q.x - W - C.x, q.y - W - C.z) > 40, 'at the lab\'s wall'); for (const o of b.animals) if (o !== q && ids.has(o.id)) assert.ok(Math.hypot(o.x - q.x, o.y - q.y) > 1); } }
    for (const g of G) for (const o of G) if (o !== g && !(g.stays && o.stays)) assert.ok(Math.hypot(g.x - o.x, g.z - o.z) > NEAR.apart[0], 'two families in one spot'); }
});
test('a family that begins as near by the dice stays where it is, and counts as one of them', () => {
  let stayed = 0; for (const seed of [1, 2, 3]) for (const [, C] of PLACES) { const b = start(seed, C), was = new Map(b.animals.map((a) => [a.id, line(a)])); for (const g of setDownNear(b, nearOf(C))) if (g.stays) { stayed++; for (const a of g.animals) assert.equal(line(a), was.get(a.id)); } } assert.ok(stayed >= 5, String(stayed));
});
test('the same families every time; asked for by a run\'s settings it is the same; asked for nobody, nothing is any different', () => {
  const C = LANDING[4], a = start(1, C); setDownNear(a, nearOf(C)); assert.deepEqual(a.animals.map(line), start(1, C, nearOf(C)).animals.map(line)); const none = start(1, C); for (const near of [null, nearOf(C, []), { x: 0, z: 0 }]) assert.deepEqual(setDownNear(none, near), []); assert.deepEqual(none.animals.map(line), start(1, C).animals.map(line));
});
