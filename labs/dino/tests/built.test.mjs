// What a building covers and what stands on the island (footprint.js, built.js): node --test labs/dino/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canStand, corners, apart, overlap, solids, bars, off, plain, read, seatOf, toOwn, toWorld } from '../footprint.js?v=3';
import { makeBuilt } from '../built.js?v=4';
import { things, inside, step } from '../walk.js?v=6';

const none = () => ({ trunks: [], animals: [], boulders: [], pieces: [], fallen: [], bushes: [], fences: [], built: [] }), flat = { heightAt: () => 5, depthAt: () => 0, around: none, half: 200 }, bench = { id: 'b1', x: 10, z: 20, turn: 0, w: 2, d: 1, tall: 0.9 };
test('a footprint turns in quarters about its middle', () => {
  assert.deepEqual(corners(bench).map((p) => p.map((v) => +v.toFixed(6))), [[9, 19.5], [11, 19.5], [11, 20.5], [9, 20.5]]); const t = { ...bench, turn: 1 }; assert.ok(corners(t).every(([x, z]) => Math.abs(Math.abs(x - 10) - 0.5) < 1e-9 && Math.abs(Math.abs(z - 20) - 1) < 1e-9));
  for (const turn of [0, 1, 2, 3]) { const [x, z] = toWorld({ ...bench, turn }, 0.7, -0.2), [a, b] = toOwn({ ...bench, turn }, x, z); assert.ok(Math.abs(a - 0.7) < 1e-9 && Math.abs(b + 0.2) < 1e-9); } assert.ok(overlap(bench, { ...bench, id: 'b2', x: 11.9 })); assert.ok(!overlap(bench, { ...bench, id: 'b2', x: 12.1 })); assert.ok(!overlap({ ...bench, turn: 1 }, { ...bench, id: 'b2', x: 11.7 }));
});
test('where it may not stand, and why: a tree, a boulder, a slope, deep water, the lab, another building', () => {
  assert.deepEqual(canStand(bench, flat), { ok: true, why: [], ids: [] }); const why = (more, b = bench) => canStand(b, { ...flat, ...more }).why;
  assert.deepEqual(canStand(bench, { ...flat, around: () => ({ ...none(), trunks: [{ id: 't4', x: 10.9, z: 20.7, r: 0.3 }] }) }), { ok: false, why: ['tree'], ids: ['t4'] }); assert.deepEqual(why({ around: () => ({ ...none(), trunks: [{ id: 't4', x: 10, z: 21.5, r: 0.3 }] }) }), []);
  assert.deepEqual(why({ around: () => ({ ...none(), boulders: [{ id: 'b', x: 10, z: 20.9, r: 0.5 }] }) }), ['boulder']); assert.deepEqual(why({ heightAt: (x) => x * 0.7 }), ['cliff']); assert.deepEqual(why({ heightAt: (x) => x * 0.2 }), []); assert.deepEqual(why({ depthAt: () => 0.8 }), ['water']); assert.deepEqual(why({ lab: { x: 10, z: 12, r: 8 } }), ['lab']); assert.deepEqual(why({ others: [{ ...bench, id: 'b2', x: 11 }] }), ['building']); assert.deepEqual(why({ others: [bench] }), [], 'it is in its own way');
});
test('nobody walks through it, nor into its corners, and it lets them past beside it', () => {
  const S = things({ ...none(), built: bars(bench, () => 5) }); assert.equal(S.length, 2); for (const [x, z] of corners(bench, -0.12)) assert.ok(S.some((s) => inside(s, x, z, 0.12)[0] > 0), 'a corner is open'); assert.ok(S.every((s) => Math.abs(s.top - 5.9) < 1e-9));
  let p = [10, 18]; for (let i = 0; i < 60; i++) p = step(...p, 0, 0.08, S); assert.ok(p[1] < 19.3, 'walked into it: ' + p); p = [12, 18]; for (let i = 0; i < 60; i++) p = step(...p, 0, 0.08, S); assert.ok(p[1] > 22, 'held up beside it');
});
test('someone who stands on its ground is shown the shortest way off it', () => { const p = off(bench, 10.1, 20.3, 0.5); assert.ok(apart(bench, ...p) >= 0.5 && Math.hypot(p[0] - 10.1, p[1] - 20.3) < 0.75); assert.equal(off(bench, 10, 22, 0.5), null); });
test('it sits level at the highest ground under it', () => { const { y, low } = seatOf(bench, (x) => x * 0.2); assert.ok(Math.abs(y - 2.2) < 1e-9 && Math.abs(low - 0.4) < 1e-9); });
test('saved, read again, and the simulation told: with the run\'s settings, and of each change after', () => {
  const sent = [], kept = [], make = (saved) => makeBuilt({ L: { world: 400 }, saved, near: none, heightAt: () => 5, waterDepthAt: () => 0, post: (m) => sent.push(m), plants: () => ({ keepOut: (l) => kept.push(l.length) }) }); const A = make(null); assert.deepEqual(A.saved(), {}); assert.deepEqual(A.starts(), []); A.api.put(bench); assert.equal(sent.length, 0, 'told before the run was there'); A.began(); assert.equal(sent.length, 1); assert.deepEqual(sent[0].put.map((s) => s[0]), ['b1.0', 'b1.1']); assert.deepEqual(kept, [1]);
  const B = make(JSON.parse(JSON.stringify(A.saved())).built); assert.deepEqual(B.api.get('b1'), { ...bench, round: false }); assert.equal(B.starts().length, 2); sent.length = 0; B.began(); assert.equal(sent.length, 0, 'told twice'); assert.ok(B.api.take('b1')); assert.deepEqual(sent[0].take, ['b1.0', 'b1.1']); assert.deepEqual(B.near(10, 20, 3), []); assert.equal(read(['x', 1, NaN, 0, 1, 1, 1]), null); assert.deepEqual(make([null, 7, ['b', 'x']]).api.list(), []); assert.equal(plain(bench).length, 8); assert.equal(solids(bench).length, 2);
});
test('turned any way: what touches and what does not goes by its real sides, and it is saved as it was turned', () => {
  const b = (id, x, z, turn, w = 2, d = 1) => ({ id, x, z, turn, w, d, tall: 1 }), A = b('a', 0, 0, 0.5);
  // (side by side at the same slant, 1.1 m apart across: free, though the boxes round their corners overlap)
  const s = Math.SQRT1_2 * 1.1; assert.equal(overlap(A, b('b', s, s, 0.5), 0.05), false); assert.equal(overlap(A, b('b', s * 0.85, s * 0.85, 0.5), 0.05), true); assert.equal(overlap(A, b('b', 0, 1.7, 0), 0.05), false); assert.equal(overlap(A, b('b', 0, 1.2, 0), 0.05), true); assert.equal(overlap(b('b', 0, 1.2, 0), A, 0.05), true);
  assert.equal(read(plain(b('a', 1, 2, 0.5))).turn, 0.5); assert.equal(read(plain(b('a', 1, 2, 3.8333))).turn, 3.8333); assert.equal(read(plain(b('a', 1, 2, -0.5))).turn, 3.5);
  const [x, z] = toWorld(A, 1, 0.5); assert.ok(Math.abs(apart(A, x, z)) < 1e-9); assert.equal(solids(A).length, 2);
});
