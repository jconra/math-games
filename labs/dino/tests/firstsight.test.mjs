// the first sight (firstsight.js): from the door of each landing place a herd of plant eaters can be seen, by the rule alone and as the simulation sets it down
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../../ecosystem-rt/island.js?v=34'; import { makeSim } from '../../ecosystem-rt/sim.js?v=53'; import { SPECIES } from '../../ecosystem-rt/species.js?v=39'; import { TICK, TPD } from '../../ecosystem-rt/world.js?v=38';
import { inClearing, LANDING } from '../clearing.js?v=2'; import { plantJungle, drawnHeight } from '../jungle.js?v=11'; import { FIRST, SIGHT, herdSpots, hiders, lightFrom, shareSeen, outlineOf } from '../firstsight.js?v=4'; import { MODELS } from '../models.js?v=4';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url))), W = L.world / 2, OUT = 10;
const at = (n, more) => { const C = { ...LANDING[n], r: 12.5 }, K = inClearing(L, C), h = C.heading; return { C, K, planted: plantJungle(K, { step: 1, more }), ground: drawnHeight(K, 1), door: { x: C.x + Math.sin(h) * OUT, z: C.z + Math.cos(h) * OUT, y: C.y, heading: h } }; };
const places = LANDING.map((_, n) => n).flatMap((n) => [1, 0].map((more) => ({ n, more, ...at(n, more) }))), kindNo = SPECIES.findIndex((s) => s.id === FIRST.kind);
const spots = (P, first) => herdSpots({ L: P.K, planted: P.planted, ground: P.ground, door: P.door, ...(first ? { first } : {}) });
const turned = (P, x, z) => { const dx = x - P.door.x, dz = z - P.door.z, f = dx * Math.sin(P.door.heading) + dz * Math.cos(P.door.heading), s = -dx * Math.cos(P.door.heading) + dz * Math.sin(P.door.heading); return { f, s, ang: Math.atan2(s, f) * 180 / Math.PI, d: Math.hypot(f, s) }; };
test('the stand-in is a kind of plant eater with a model and a size, set down near but not at the door', () => { assert.ok(kindNo >= 0 && !SPECIES[kindNo].meat && MODELS[FIRST.kind]); assert.ok(FIRST.near >= 8 && FIRST.near < SIGHT.far); });
test('at each landing place and the way its door looks, with all the undergrowth and with a few: the first whole and plain before the door, the rest about it, none in the clearing or in a trunk', () => {
  for (const P of places) { const r = spots(P), name = `place ${P.n}, undergrowth ${P.more}`, half = outlineOf(Object.keys(MODELS[FIRST.kind])[0]).len / 2; assert.equal(r.kind, FIRST.kind); assert.ok(r.spots.length >= 6, name); assert.ok(r.seen[0] >= 0.7, `${name}: ${r.seen[0]} of the first is seen`); assert.ok(r.seen.filter((v) => v > 0.35).length >= 3, `${name}: ${r.seen.map((v) => v.toFixed(2))}`);
    r.spots.forEach(([x, z, h], i) => { const t = turned(P, x, z); assert.ok(t.d >= FIRST.near - 0.01 && t.d <= SIGHT.far + 0.01 && Math.abs(t.ang) <= SIGHT.aside + 0.01, name); assert.ok(Math.hypot(x - P.C.x, z - P.C.z) > P.C.r + 1 + half, `${name}: in the clearing`); if (!i) assert.ok(Math.abs(t.ang) + Math.atan2(half * 0.85, t.d) * 57.3 <= SIGHT.ahead + 3, `${name}: the first is ${t.ang.toFixed(0)} degrees aside`);
      for (const [a, b] of r.spots.slice(i + 1)) assert.ok(Math.hypot(a - x, b - z) > 1.2 * 2 * half * 0.99, name); }); assert.deepEqual(spots(P), r); }
});
// (start 1 is the game's own)
test('and there they are at eight in the morning, when the door opens: the run\'s own animals, feeding, alive, at least one in plain sight from the door', () => {
  for (const P of places) for (const seed of P.more ? [1, 2] : [1]) { const r = spots(P), sim = makeSim({ seed, world: { clearing: { x: P.C.x, z: P.C.z, r: P.C.r }, first: { kind: r.kind, spots: r.spots } } }, { land: L }); sim.runTo(TPD / 12);
    const H = hiders({ L: P.K, planted: P.planted, door: P.door }), body = outlineOf(Object.keys(MODELS[r.kind])[0]), seen = [];
    for (const a of sim.animals) { const t = Math.max(0, Math.min(a.next - a.last, sim.tick - a.last)) * TICK, x = a.x0 + a.vx * t - W, z = a.y0 + a.vy * t - W, q = turned(P, x, z); if (a.k === kindNo && q.d < 60 && Math.abs(q.ang) < 40) { const s = a.len / body.len, b = { len: a.len, points: body.points.map(([u, v]) => [u * s, v * s]), head: body.head.map(([u, v]) => [u * s, v * s]) }; seen.push({ q, a, v: shareSeen(H, P.ground, [P.door.x, P.door.y + 1.62, P.door.z], b, x, z, a.h) }); } }
    assert.ok(seen.length >= (seed === 1 ? 3 : 2), `place ${P.n}, start ${seed}: ${seen.length} by the door`); assert.ok(seen.some((s) => s.v >= 0.75 && Math.abs(s.q.ang) < (seed === 1 ? 15 : 30)), `place ${P.n}, start ${seed}: ${seen.map((s) => s.v.toFixed(2))}`);
    assert.ok(sim.carcasses.every((c) => Math.hypot(c.x - W - P.door.x, c.y - W - P.door.z) > 80), 'something lies dead before the door'); }
});
test('any plant eater can be asked for, as near or as far as wanted; one place with everything hidden gives none', () => {
  const P = places[0]; for (const [kind, near] of [['plateback', 24], ['longneck', 40], ['duckbill', 16]]) { const r = spots(P, { kind, near }); assert.ok(r.spots.length >= 4, kind); assert.ok(r.seen[0] > 0.8, kind); assert.ok(r.spots.every(([x, z]) => turned(P, x, z).d >= near - 0.01)); }
  const wall = []; for (let a = -40; a <= 40; a += 0.5) wall.push(P.door.x + Math.sin(P.door.heading + a / 57.3) * 6, P.door.y - 1, P.door.z + Math.cos(P.door.heading + a / 57.3) * 6, 14); for (let a = -40; a <= 40; a += 0.5) wall.push(P.door.x + Math.sin(P.door.heading + a / 57.3) * 11, P.door.y - 1, P.door.z + Math.cos(P.door.heading + a / 57.3) * 11, 14);
  assert.deepEqual(herdSpots({ L: P.K, planted: { figBush: Float32Array.from(wall) }, ground: P.ground, door: P.door }).spots, []);
});
test('what hides a thing: ground and trunks wholly, leaves a good deal, nothing behind it or to the side', () => {
  const flat = () => 0, tree = [{ x: 0, y: 0, z: 10, w: 3, lo: 5, hi: 10, stem: 0.3, pass: 0.2 }], see = (H, x, y, z, g = flat) => lightFrom(H, g, 0, 1.6, 0, x, y, z);
  assert.equal(see(tree, 0, 1.6, 20), 0); assert.equal(see(tree, 2, 1.6, 20), 1); assert.equal(see(tree, 0, 1.6, 8), 1); assert.ok(Math.abs(see(tree, 2, 13.4, 20) - 0.2) < 1e-9); assert.equal(see([], 0, 1, 40, (x, z) => (z > 15 && z < 25 ? 6 : 0)), 0);
});
