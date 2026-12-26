// The plan of your fences (src/plans.js, src/pens.js) over the island's own fences (labs/dino/fencing.js): what a plan takes, what your wood builds, a ring never without a gate,
// taking down, and all of it kept and opened again.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makePlans, used, MAKES } from '../src/plans.js';
import { pockets, makeWay } from '../src/pens.js';
import { fence as labSum, sides, long } from '../../labs/holo-ui/logic.js?v=7';
import { makeFencing } from '../../labs/dino/fencing.js?v=4';

const LAB = { x: 0, z: 0, r: 12.5, door: [0, 17] };
// an island of level ground, with the trees and boulders it is given
const island = ({ saved = null, trunks = [], boulders = [], wet = () => 0 } = {}) => makeFencing({ L: { world: 4000 }, saved, clearing: LAB, near: () => ({ trunks, boulders, pieces: [], fallen: [], stumps: [] }), heightAt: () => 5, waterDepthAt: wet, post() {}, draw: async () => ({ recs: new Map(), stand() {}, fall() {}, swing() {}, setFine() {}, setFull() {} }) });
const plans = (o = {}, saved = null, I = island(o)) => Object.assign(makePlans({ fence: I.api, lab: LAB, saved }), { I });
const draw = (P, pts) => pts.map((p) => P.click(p));
const RING = [[-8, 14], [-8, 24], [8, 24], [8, 14]], AWAY = [[40, 40], [50, 40], [50, 52], [40, 52]];
const passes = (P) => pockets({ walls: P.all().filter((p) => !p.gate).map((p) => [p.a, p.b]), gates: P.all().filter((p) => p.gate).map((p) => [p.a, p.b]), lab: LAB }).length === 0;

test('what a run takes is the Hologram UI Lab\'s own sum, to the log, for lines and rings of any length', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 60; k++) {
    const n = 2 + Math.floor(rnd() * 5), closed = n > 2 && rnd() < 0.5, pts = Array.from({ length: n }, (_, i) => [60 + 14 * Math.sin(i / n * 6.28) + rnd() * 4, 60 + 14 * Math.cos(i / n * 6.28) + rnd() * 4]), P = plans(); draw(P, pts); if (closed) assert.equal(P.click(pts[0]), 'ring');
    const S = P.need(), F = labSum(pts, closed); assert.deepEqual([S.posts, S.rails, S.logs], [F.posts, F.rails, F.logs]); assert.ok(Math.abs(S.length - F.length) < 0.02);
  } assert.deepEqual(MAKES, { posts: 2, rails: 3, bay: 3 });
});
test('building it piece by piece takes just what the plan said, and taking it down gives it all back', () => {
  for (const pts of [[[30, 30], [47, 30]], AWAY]) {
    const P = plans(); draw(P, pts); if (pts.length > 2) P.click(pts[0]); const all = P.need().logs, R = P.runs[0]; let wood = 0, at = P.next([pts[0][0] + 5, pts[0][1] + 1]); at = { ...at, dir: 1, from: at.piece.n }; const order = [];
    while (at) { wood += P.cost(at.run, at.piece.n); assert.ok(P.build(at.run, at.piece.n)); order.push(at.piece.n); at = P.after(at); }
    assert.equal(wood, all); assert.equal(order.length, R.pieces.length); assert.equal(new Set(order).size, order.length); assert.equal(P.need().left.logs, 0); assert.equal(P.need().built.logs, all);
    let back = 0; for (let n = 0; n < R.pieces.length; n++) back += P.down(R, n).logs; assert.equal(back, all); assert.equal(R.id, null); assert.deepEqual(P.I.api.runs(), []); assert.equal(P.need().left.logs, all);
  }
});
test('so many logs build so much: a piece at a time, never one that cannot be paid for', () => {
  const P = plans(); draw(P, [[30, 30], [50, 30]]); let wood = 5, n = 0, at = P.next([30, 31]); at = { ...at, dir: 1, from: 0 }; while (at && P.cost(at.run, at.piece.n) <= wood) { wood -= P.cost(at.run, at.piece.n); P.build(at.run, at.piece.n); n++; at = P.after(at); }
  assert.equal(n, 3); assert.equal(wood, 0); assert.equal(used(P.runs[0].pieces, (p) => p.built).logs, 5);
});
test('a ring never closes without a gate: the bay nearest the lab\'s door, and there is always a way out', () => {
  const P = plans(); assert.deepEqual(draw(P, AWAY), ['post', 'post', 'post', 'post']); assert.equal(P.runs[0].pieces.some((p) => p.gate), false); assert.equal(P.click([40.2, 40.3]), 'ring'); assert.equal(P.now, null); assert.equal(P.runs[0].pieces.filter((p) => p.gate).length, 1); assert.ok(passes(P));
  const g = P.runs[0].pieces.find((p) => p.gate); assert.ok(Math.hypot(g.a[0], g.a[1] - 17) < 48, 'on the side toward the door');
});
test('a line from the lab\'s wall round its door and back to the wall is a ring too, and gets its gate; its ends stand at the wall', () => {
  const P = plans(), did = draw(P, [[-8, 10], ...RING.slice(1, 3), [8, 10]]); assert.equal(did[3], 'ring'); assert.equal(P.now, null); const R = P.runs[0]; for (const p of [R.points[0], R.points[3]]) assert.ok(Math.abs(Math.hypot(...p) - 12.68) < 1e-6);
  assert.ok(R.pieces.every((p) => p.ok), JSON.stringify(R.pieces.filter((p) => !p.ok).map((p) => p.why))); assert.equal(R.pieces.filter((p) => p.gate).length, 1); assert.ok(passes(P)); const g = R.pieces.find((p) => p.gate); assert.ok(g.a[1] > 20, 'straight out from the door');
});
test('two lines that make a ring between them get a gate as well; one that shuts nothing in has none', () => {
  const P = plans(); draw(P, [[40, 40], [40, 52], [50, 52]]); assert.equal(P.click([50, 52]), 'end'); assert.equal(P.runs[0].pieces.some((p) => p.gate), false); assert.equal(P.click([50.3, 52.2]), 'post'); assert.equal(P.runs.length, 1, 'taken up again at its end');
  P.click([50, 52]); assert.equal(P.click([44, 52]), 'post'); assert.equal(P.runs.length, 2, 'a post in the middle of a line begins another'); P.click([44, 60]); P.click([36, 60]); assert.equal(P.click([40, 40]), 'ring'); assert.equal(P.all().filter((p) => p.gate).length, 1); assert.ok(passes(P));
});
test('Gate and a click makes another bay the gate, the one before a bay again; also once building has begun; one that stands stays', () => {
  const P = plans(); draw(P, AWAY); P.click(AWAY[0]); const R = P.runs[0], G = () => R.pieces.filter((p) => p.gate).map((p) => p.n), g0 = G()[0]; assert.ok(P.gate(R, 9)); assert.deepEqual(G(), [9]); assert.equal(P.gate(R, 9), false);
  P.build(R, 0); assert.ok(R.id); assert.ok(P.gate(R, 4)); assert.deepEqual(G(), [4]); assert.equal(R.swaps.size, 2); assert.ok(P.gate(R, 9)); assert.deepEqual(G(), [9]); assert.equal(R.swaps.size, 0); assert.equal(P.I.api.runs().length, 1); assert.ok(passes(P));
  P.gate(R, 4); assert.ok(P.build(R, 4)); const S = P.need(); assert.equal(S.built.pieces, 2); assert.ok(P.gate(R, 7)); assert.deepEqual(G(), [4, 7]); assert.equal(P.gate(R, 0), false, 'a bay that stands is taken down first'); assert.ok(g0 >= 0);
  let logs = 0; for (let n = 0; n < R.pieces.length; n++) logs += P.down(R, n).logs; assert.equal(logs, S.built.logs); assert.deepEqual(P.I.api.runs(), []); assert.deepEqual(G(), [4, 7]);
});
test('a piece that cannot stand says why and what is in its way, is not built, and the line stops at it; felled, it is free', () => {
  const T = { id: 't41', x: 37, z: 30, r: 0.3, kind: 'fig' }, trunks = [T], P = plans({ trunks }); draw(P, [[30, 30], [44, 30]]); P.click([44, 30]); const R = P.runs[0]; assert.deepEqual(P.need().barred.map((p) => [p.n, p.why, p.ids]), [[3, ['tree'], ['t41']]]); assert.equal(P.build(R, 3), false);
  let at = { ...P.next([30, 31]), dir: 1, from: 0 }, done = []; while (at) { P.build(at.run, at.piece.n); done.push(at.piece.n); at = P.after(at); } assert.deepEqual(done, [0, 1, 2]); trunks.length = 0; P.look(); assert.equal(P.need().barred.length, 0); assert.ok(P.build(R, 3));
});
test('Undo goes back a post at a time and opens a ring again; Clear takes the light away and leaves what stands', () => {
  const P = plans(); draw(P, AWAY); P.click(AWAY[0]); P.undo(); assert.equal(P.runs[0].closed, false); assert.equal(P.now, P.runs[0]); assert.equal(P.all().some((p) => p.gate), false); for (let i = 0; i < 4; i++) P.undo(); assert.equal(P.any, false); assert.equal(P.canUndo, false);
  draw(P, AWAY); P.click(AWAY[0]); draw(P, [[60, 60], [66, 60]]); P.build(P.runs[0], 0); P.build(P.runs[0], 1); P.clear(); assert.equal(P.runs.length, 1); assert.equal(P.need().pieces, 2); assert.equal(P.need().left.pieces, 0); assert.equal(P.canClear, false);
});
test('a side too short for a bay, a click on the same spot, one on the lab\'s roof', () => { const P = plans(); assert.equal(P.click([3, 2]), null); P.click([40, 40]); assert.equal(P.click([41, 40]), 'post'); assert.equal(P.runs[0].pieces.length, 1); assert.equal(P.click([41.1, 40]), 'end'); });
test('kept and opened again: points, gate, what stands, what is wanted no more, and the line being drawn', () => {
  const P = plans(); draw(P, AWAY); P.click(AWAY[0]); const R = P.runs[0]; P.gate(R, 9); P.build(R, 0); P.build(R, 1); P.gate(R, 4); P.build(R, 4); P.I.api.open(R.pieces[4].id); R.paid = true; R.off.add(8); P.look(); draw(P, [[60, 60], [66, 60], [66, 70]]);
  const kept = JSON.parse(JSON.stringify({ plan: P.plain(), world: P.I.saved() })), Q = plans({}, kept.plan, island({ saved: kept.world.fences })), view = (X) => X.runs.map((r) => ({ p: r.points, c: r.closed, q: r.paid, L: r.pieces.map((p) => [p.n, p.gate, p.built, p.open, p.off]) })); assert.deepEqual(view(Q), view(P)); assert.equal(Q.now, Q.runs[1]); assert.deepEqual(Q.need(), P.need());
  assert.equal(Q.click([72, 70]), 'post'); assert.ok(Q.build(Q.runs[0], 5));
});
test('a save from before there were plans, or with nonsense in it, opens; what stands on the island is taken up', () => {
  for (const s of [null, undefined, {}, { runs: 'x' }, { runs: [null, { p: [1] }, { p: [NaN, 2] }, { p: ['a', 'b', 3, 4] }] }]) assert.ok(plans({}, s).runs.length <= 1);
  const I = island(); const id = I.api.lay({ points: AWAY, closed: true, gates: [2] }); I.api.build([id + '.0', id + '.2']); const world = JSON.parse(JSON.stringify(I.saved())), P = plans({}, null, island({ saved: world.fences })); assert.equal(P.runs.length, 1); assert.equal(P.need().built.pieces, 2); assert.deepEqual(P.runs[0].pieces.filter((p) => p.gate).map((p) => p.n), [2]);
  // (a plan whose island begins anew: the lines are there, nothing of them stands)
  const kept = P.plain(), Q = plans({}, kept); assert.equal(Q.runs[0].id, null); assert.equal(Q.need().built.pieces, 0); assert.deepEqual(Q.runs[0].pieces.filter((p) => p.gate).map((p) => p.n), [2]);
});
test('a way on foot goes round a fence, or through its gate and says which; none where there is none', () => {
  const S = sides(AWAY, true), walls = S.slice(1), gate = [[44, 40], [46, 40]], ends = [[[40, 40], [44, 40]], [[46, 40], [50, 40]]], W = makeWay({ from: [45, 46], to: [45, 60], walls: [...walls, ...ends], gates: [gate] }); assert.ok(W.some((p) => p.gate === 0)); assert.ok(Math.hypot(W.at(-1).x - 45, W.at(-1).z - 60) < 0.01);
  assert.equal(makeWay({ from: [45, 46], to: [45, 60], walls: S }), null); const R = makeWay({ from: [45, 36], to: [45, 60], walls: S }); assert.ok(R && R.every((p) => p.gate < 0)); assert.ok(R.length < 7, 'straight where it can be'); assert.ok(R.reduce((s, p, i) => s + (i ? long([[R[i - 1].x, R[i - 1].z], [p.x, p.z]]) : 0), 0) < 45);
});
test('planning shut with a line half drawn: it ends at its last post, one post alone is let go, and a click on its end goes on from there', () => {
  const P = plans(); draw(P, [[30, 30], [38, 30], [38, 38]]); P.point([44, 44]); P.leave(); assert.equal(P.now, null); assert.equal(P.runs.length, 1); assert.equal(P.runs[0].points.length, 3); assert.equal(P.click([38.2, 38.1]), 'post'); assert.equal(P.now, P.runs[0]); P.click([46, 38]); assert.equal(P.runs[0].points.length, 4);
  P.leave(); P.click([60, 60]); assert.equal(P.runs.length, 2); P.leave(); assert.equal(P.runs.length, 1); assert.ok(passes(P));
});
test('the first post clicked twice is one post, and still there', () => { const P = plans(); assert.equal(P.click([30, 30]), 'post'); assert.equal(P.click([30.1, 30.1]), null); assert.equal(P.runs.length, 1); assert.equal(P.click([36, 30]), 'post'); assert.equal(P.runs[0].points.length, 2); });
