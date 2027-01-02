// the island as one piece (island.js): the clearing, the ground's exact height, long work done in steps, the dials, the walker
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
import { clearingPosts, CLEAR_WALK, CLEAR_PLANT } from '../../ecosystem-rt/physics.js?v=36';
import { makeSim } from '../../ecosystem-rt/sim.js?v=57';
import { inClearing, clearedAt, landingPlaces, LANDING, WIDER, UNDER, LIP, EASE, PLANT } from '../clearing.js?v=2';
import { plantJungle, drawnHeight, TREES, TRUNK_SHARE } from '../jungle.js?v=11';
import { chunkArrays, heightIn, forestCount, looks, grassSpots, CHUNK } from '../land.js?v=7';
import { drain, gently } from '../steps.js?v=2';
import { DIALS, ORDER, TIERS, setTier, on } from '../dials.js?v=7';
import { step, inside, things } from '../walk.js?v=6';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url)));
const R = 12.5, C = { ...LANDING[0], r: R }, K = inClearing(L, C);

test('the ground of a clearing: level at its edge, lower inside, the land\'s own again a few metres out', () => {
  for (const h of [C.y - 5, C.y - 0.1, C.y, C.y + 0.1, C.y + 6]) {
    assert.ok(Math.abs(clearedAt(C, h, R) - C.y) < 1e-9, 'level at r'); for (const d of [0, 5, R - LIP]) assert.ok(clearedAt(C, h, d) < C.y - 0.3, 'below y - 0.3 inside');
    assert.ok(Math.abs(clearedAt(C, h, R + EASE) - h) < 1e-9 && clearedAt(C, h, R + EASE + 3) === h, 'the land\'s own from r + 4');
    let was = clearedAt(C, h, R); for (let d = R; d <= R + EASE; d += 0.05) { const v = clearedAt(C, h, d); assert.ok((v - was) * Math.sign(h - C.y) >= -1e-9, 'eased one way only'); was = v; }
  }
  assert.equal(UNDER > 0.3, true); assert.equal(PLANT, CLEAR_PLANT);
});
test('a land with a clearing leaves the land file itself alone, and one without is the very same land', () => {
  const h = L.heightAt(C.x, C.z); assert.equal(inClearing(L, null), L); assert.ok(K.heightAt(C.x, C.z) < C.y - 0.3); assert.equal(L.heightAt(C.x, C.z), h); assert.equal(L.clearing, undefined);
});
test('no plant stands within r + 1.5 m, and everywhere else they stand as they did', () => {
  const how = { step: 1, more: 1 }, A = plantJungle(L, how), B = plantJungle(K, how), key = (P, i) => P[i * 4] + ',' + P[i * 4 + 2]; let gone = 0;
  for (const k in A) { if (!(A[k] instanceof Float32Array)) continue; const b = new Set(); for (let i = 0; i < B[k].length / 4; i++) { b.add(key(B[k], i)); assert.ok(Math.hypot(B[k][i * 4] - C.x, B[k][i * 4 + 2] - C.z) >= R + 1.5 - 1e-3, k); } for (let i = 0; i < A[k].length / 4; i++) if (!b.has(key(A[k], i))) { gone++; assert.ok(Math.hypot(A[k][i * 4] - C.x, A[k][i * 4 + 2] - C.z) < R + 1.5 + 1e-3, 'only those in it are gone'); } }
  assert.ok(gone > 0); const g = grassSpots(K, C.x, C.z, 40, 1.5, 3); const list = Array.isArray(g) ? g.flat() : g; assert.ok(list.length > 0);
});
test('no animal walks inside r + 1: a clearing on their busiest ground is never stepped in, and none asked for changes nothing', () => {
  const P = clearingPosts({ r: R }); for (let k = 0; k < 720; k++) { const a = k / 360 * Math.PI, x = Math.cos(a) * (R + CLEAR_WALK - 0.06), z = Math.sin(a) * (R + CLEAR_WALK - 0.06); assert.ok(P.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1), 'a way between the posts'); }
  const base = makeSim({ seed: 5 }, { land: L }), busy = new Map(), W = L.world / 2; assert.equal(base.world.clearing, null);
  for (let t = 60; t <= 1800; t += 60) { base.runTo(t); for (const a of base.animals) busy.set(a.cell, (busy.get(a.cell) || 0) + 1); }
  const [c] = [...busy].sort((a, b) => b[1] - a[1])[0], w = base.world.W, cell = L.world / w, x = (c % w + 0.5) * cell - W, z = (Math.floor(c / w) + 0.5) * cell - W;
  const sim = makeSim({ seed: 5, world: { clearing: { x, z, r: R } } }, { land: L }); let near = 0;
  for (let t = 1; t <= 2400; t++) { sim.runTo(t); for (const a of sim.animals) { const f = Math.min(t - a.last, a.next - a.last) * 0.5, d = Math.hypot(a.x0 + a.vx * f - x - W, a.y0 + a.vy * f - z - W); if (d < 40) near++; assert.ok(d >= R + CLEAR_WALK - 0.05, 'an animal ' + (R + CLEAR_WALK - d).toFixed(2) + ' m inside at tick ' + t); } }
  assert.ok(near > 200, 'animals went by it: ' + near);
});
test('the height of the drawn ground is read off the very triangles drawn', () => {
  const F = forestCount(L), cc = looks(), ci = 11, cj = 8, a = chunkArrays(L, ci, cj, 1, cc, F, false), p = { is: a.is, js: a.js, pos: a.pos, index: a.index }, D = drawnHeight(L, 1), x0 = (ci * CHUNK + 0.5) * L.cell - L.world / 2, z0 = (cj * CHUNK + 0.5) * L.cell - L.world / 2; let n = 0;
  for (let k = 0; k < 400; k++) { const x = x0 + (k * 7.31) % (CHUNK * L.cell), z = z0 + (k * 3.77) % (CHUNK * L.cell), h = heightIn(p, L, x, z); if (!(h === h)) continue; n++; assert.ok(Math.abs(h - D(x, z)) < 1e-3); }
  assert.ok(n > 300); assert.ok(Number.isNaN(heightIn(p, L, x0 - 500, z0)));
});
test('the first three landing places are the ones the rule has always found, at their own numbers (a saved game keeps its place\'s)', () => {
  const list = landingPlaces(L); assert.deepEqual(list.map((p) => [p.x, p.z, +p.y.toFixed(2)]), LANDING.slice(0, 3).map((p) => [p.x, p.z, p.y])); assert.ok(LANDING.length > 3 && WIDER.apart >= 200);
});
test('long work in steps gives what it gives all at once, and lets frames through', async () => {
  const work = function* () { let s = 0; for (let i = 0; i < 40; i++) { const t = performance.now(); while (performance.now() - t < 1); s += i; yield; } return s; };
  let frames = 0; assert.equal(drain(work()), 780); assert.equal(await gently(work(), { ms: 5, frame: async () => { frames++; } }), 780); assert.ok(frames >= 4, 'frames ' + frames);
});
test('the dials: each with its lowest step first, a quality one step for each, and an order naming them all', () => {
  assert.deepEqual([...ORDER].sort(), Object.keys(DIALS).sort());
  for (const d of Object.values(DIALS)) { assert.equal(d.steps.length, d.values.length); assert.equal(d.tiers.length, TIERS.length); let got = null; const off = on(d.name, (v, s) => { got = [v, s]; }); for (let s = 0; s < d.steps.length; s++) { d.set(s); assert.deepEqual(got, [d.values[s], s]); } d.set(99); assert.equal(d.step, d.steps.length - 1); off(); }
  setTier('potato'); assert.equal(DIALS.shadows.value, 0); DIALS.shadows.set(2); setTier('normal', { keep: ['shadows'] }); assert.equal(DIALS.shadows.step, 2); setTier('normal'); assert.equal(DIALS.shadows.value, 1024);
});
test('a walker slides along a trunk and an animal and is never inside one', () => {
  const S = [{ x: 0, z: -2, r: 0.5 }, { x: 3, z: 0, r: 0.6, heading: 0.7, half: 1.5 }]; let x = 0.05, z = 0;
  for (let k = 0; k < 200; k++) { [x, z] = step(x, z, 0, -0.05, S); for (const s of S) assert.ok(inside(s, x, z, 0.3)[0] < 0.02); } assert.ok(z < -3, 'he got round it: ' + z);
  // (between two trunks too close to pass he stays; and an animal that walks onto him moves him aside)
  const T = [{ x: -0.5, z: -2, r: 0.4 }, { x: 0.5, z: -2, r: 0.4 }]; x = 0; z = 0; for (let k = 0; k < 100; k++) [x, z] = step(x, z, 0, -0.05, T); assert.ok(z > -2, 'he does not squeeze through');
  [x, z] = step(3, 0, 0, 0, S); assert.ok(inside(S[1], x, z, 0.3)[0] < 0.02);
  assert.equal(things({ trunks: [S[0]], animals: [{ x: 0, z: 0, wide: 1, half: 1, heading: 0, air: 30 }] }).length, 1, 'one flying over is not in the way');
});
test('every plant with a trunk has a share for how thick it is to walk round', () => { for (const k of TREES) assert.ok(TRUNK_SHARE[k] > 0 && TRUNK_SHARE[k] < 0.2, k); });
