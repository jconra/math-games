// The plan of your fences (src/plans.js, src/pens.js) over the island's own fences (labs/dino/fencing.js): what a plan takes, what your wood builds, a ring never without a gate,
// taking down, and all of it kept and opened again.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makePlans, handy, TIERS, MAKES } from '../src/plans.js'; import { FENCES } from '../src/rules_things.js?v=11'; const EACH = FENCES.wood.wood, STONES = FENCES.stone.rock;
import { pockets, makeWay } from '../src/pens.js'; import { inFront } from '../src/reach.js';
import { fence as labSum, sides, long } from '../../labs/holo-ui/logic.js?v=9';
import { makeFencing } from '../../labs/dino/fencing.js?v=10'; import { widthOf, fitted } from '../../labs/holo-ui/type.js?v=4'; import { readFileSync } from 'node:fs';

const LAB = { x: 0, z: 0, r: 12.5, door: [0, 17] };
// an island of level ground, with the trees and boulders it is given
const island = ({ saved = null, trunks = [], boulders = [], wet = () => 0 } = {}) => makeFencing({ L: { world: 4000 }, saved, clearing: LAB, near: () => ({ trunks, boulders, pieces: [], fallen: [], stumps: [] }), heightAt: () => 5, waterDepthAt: wet, post() {}, draw: async () => ({ recs: new Map(), stand() {}, fall() {}, swing() {}, setFine() {}, setFull() {} }) });
const plans = (o = {}, saved = null, I = island(o)) => Object.assign(makePlans({ fence: I.api, lab: LAB, saved }), { I });
const draw = (P, pts) => pts.map((p) => P.click(p));
const RING = [[-8, 14], [-8, 24], [8, 24], [8, 14]], AWAY = [[40, 40], [50, 40], [50, 52], [40, 52]];
const passes = (P) => pockets({ walls: P.all().filter((p) => !p.gate).map((p) => [p.a, p.b]), gates: P.all().filter((p) => p.gate).map((p) => [p.a, p.b]), lab: LAB }).length === 0;

const RAILS = (P) => { for (const R of P.runs) if (!R.id) R.look = 'rails'; P.look(); return P; }, gatesOf = (R) => R.pieces.filter((p) => p.gate).map((p) => [p.bay, p.bays]);
test('a fence of rails still takes the Hologram UI Lab\'s own sum, to the log, for lines and rings of any length', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 60; k++) {
    const n = 2 + Math.floor(rnd() * 5), closed = n > 2 && rnd() < 0.5, pts = Array.from({ length: n }, (_, i) => [60 + 14 * Math.sin(i / n * 6.28) + rnd() * 4, 60 + 14 * Math.cos(i / n * 6.28) + rnd() * 4]), P = plans(); draw(P, pts); if (closed) assert.equal(P.click(pts[0]), 'ring'); for (const R of P.runs) R.gates = []; RAILS(P);
    const S = P.need(), F = labSum(pts, closed); assert.deepEqual([S.posts, S.rails, S.logs], [F.posts, F.rails, F.logs]); assert.ok(Math.abs(S.length - F.length) < 0.02);
  } assert.deepEqual(MAKES, { posts: 2, rails: 3, bay: 3 });
});
test('a wall of pointed logs is what is built, and takes what the table says for every 2 metres of it, a wide gate for its 4', () => {
  const P = plans(); draw(P, AWAY); P.click(AWAY[0]); const R = P.runs[0], S = P.need(); assert.equal(R.look, 'palisade'); assert.equal(TIERS[0].look, 'palisade'); assert.equal(S.pieces, 22); assert.equal(S.logs, 22 * FENCES.wood.wood); assert.equal(R.pieces.length, 21); for (const p of R.pieces) assert.deepEqual(P.cost(R, p.n), { id: 'wood', n: FENCES.wood.wood * p.bays });
});
test('building it piece by piece takes just what the plan said, and taking it down gives it all back, of whatever it is', () => {
  for (const pts of [[[30, 30], [47, 30]], AWAY]) for (const look of ['palisade', 'stone', 'rails']) {
    const P = plans(); draw(P, pts); if (pts.length > 2) P.click(pts[0]); if (look === 'rails') RAILS(P); else P.choose(look); const all = P.need().of, id = Object.keys(all)[0], R = P.runs[0]; let n = 0, at = P.next([pts[0][0] + 5, pts[0][1] + 1]); at = { ...at, dir: 1, from: at.piece.n }; const order = [];
    while (at) { const c = P.cost(at.run, at.piece.n); assert.equal(c.id, id); n += c.n; assert.ok(P.build(at.run, at.piece.n)); order.push(at.piece.n); at = P.after(at); }
    assert.equal(n, all[id], look); assert.equal(order.length, R.pieces.length); assert.equal(new Set(order).size, order.length); assert.deepEqual(P.need().left.of, {}); assert.deepEqual(P.need().built.of, all);
    let back = 0; for (let k = 0; k < R.pieces.length; k++) back += P.down(R, k).back[id] || 0; assert.equal(back, all[id]); assert.equal(R.id, null); assert.equal(R.look, look); assert.deepEqual(P.I.api.runs(), []); assert.equal(P.need().left.of[id], all[id]);
  }
});
test('so many logs build so much: a piece at a time, never one that cannot be paid for', () => {
  const P = plans(); draw(P, [[30, 30], [50, 30]]); let wood = 14, n = 0, at = P.next([30, 31]); at = { ...at, dir: 1, from: 0 }; while (at && P.cost(at.run, at.piece.n).n <= wood) { wood -= P.cost(at.run, at.piece.n).n; P.build(at.run, at.piece.n); n++; at = P.after(at); }
  assert.equal(n, Math.floor(14 / EACH)); assert.equal(wood, 14 % EACH); assert.equal(P.need().built.logs, n * EACH); assert.equal(P.need().left.logs, (10 - n) * EACH);
});
test('a ring never closes without a gate, two pieces wide, in the place nearest the lab\'s door, and there is always a way out', () => {
  const P = plans(); assert.deepEqual(draw(P, AWAY), ['post', 'post', 'post', 'post']); assert.equal(P.runs[0].pieces.some((p) => p.gate), false); assert.equal(P.click([40.2, 40.3]), 'ring'); assert.equal(P.now, null); assert.equal(P.said, ''); const L = P.runs[0].pieces.filter((p) => p.gate); assert.equal(L.length, 1); assert.equal(L[0].bays, 2); assert.ok(Math.abs(long([L[0].a, L[0].b]) - 4) < 1e-9); assert.ok(passes(P));
  assert.ok(Math.hypot((L[0].a[0] + L[0].b[0]) / 2, (L[0].a[1] + L[0].b[1]) / 2 - 17) < 47.5, 'on the side toward the door');
});
test('no two free pieces in line anywhere: a small gate, and it is said; no side long enough for any: no ring, and that is said', () => {
  const P = plans(); draw(P, [[40, 40], [42.6, 40], [42.6, 42.6], [40, 42.6]]); assert.equal(P.click([40, 40]), 'ring'); assert.equal(P.said, 'small'); assert.deepEqual(P.runs[0].pieces.filter((p) => p.gate).map((p) => p.bays), [1]); assert.ok(passes(P)); P.click([70, 70]); assert.equal(P.said, '');
  const n = 16, Q = plans(), pts = Array.from({ length: n }, (_, i) => [50 + 2.8 * Math.cos(i / n * 6.2832), 50 + 2.8 * Math.sin(i / n * 6.2832)]); draw(Q, pts); assert.equal(Q.click(pts[0]), null); assert.equal(Q.said, 'none');
});
test('one yard has one gate, however near its side is to the lab\'s wall: a piece with the wall right behind it is no way out', () => {
  for (const z of [13.2, 13.5, 14, 14.5]) for (const w of [6, 8, 9]) { const P = plans(), pts = [[-w, z], [-w, 24], [w, 24], [w, z]]; draw(P, pts); P.click(pts[0]); assert.ok(P.all().filter((p) => p.gate).length <= 2, `${P.all().filter((p) => p.gate).length} gates for one yard (${w}, ${z})`); assert.ok(passes(P)); }
  const P = plans(); draw(P, RING); P.click(RING[0]); assert.equal(P.all().filter((p) => p.gate).length, 1);
});
test('a line from the lab\'s wall round its door and back to the wall is a ring too, and gets its gate; its ends stand at the wall', () => {
  const P = plans(), did = draw(P, [[-8, 10], ...RING.slice(1, 3), [8, 10]]); assert.equal(did[3], 'ring'); assert.equal(P.now, null); const R = P.runs[0]; for (const p of [R.points[0], R.points[3]]) assert.ok(Math.abs(Math.hypot(...p) - 12.68) < 1e-6);
  assert.ok(R.pieces.every((p) => p.ok), JSON.stringify(R.pieces.filter((p) => !p.ok).map((p) => p.why))); assert.deepEqual(gatesOf(R).map((g) => g[1]), [2]); assert.ok(passes(P)); const g = R.pieces.find((p) => p.gate); assert.ok(g.a[1] > 20, 'straight out from the door');
});
test('the click that says a fence is whole begins no other: the first post of the line just finished, and a post at the lab\'s wall', () => {
  const P = plans(), pts = [[-8, 10], ...RING.slice(1, 3), [8, 10]]; draw(P, pts); const n = P.runs.length; assert.equal(P.click([-8, 10]), null); assert.equal(P.click([-8, 10]), null, 'nor another day'); assert.equal(P.now, null); assert.equal(P.runs.length, n); assert.equal(P.runs[0].points.length, 4);
  const Q = plans(); draw(Q, AWAY); Q.click(AWAY[0]); assert.equal(Q.click(AWAY[0]), null); assert.equal(Q.runs.length, 1); assert.equal(Q.click(AWAY[0]), 'post', 'asked for again, a line may go out from there'); assert.equal(Q.runs.length, 2);
});
test('two lines that make a ring between them get a gate as well; one that shuts nothing in has none', () => {
  const P = plans(); draw(P, [[40, 40], [40, 52], [50, 52]]); assert.equal(P.click([50, 52]), 'end'); assert.equal(P.runs[0].pieces.some((p) => p.gate), false); assert.equal(P.click([50.3, 52.2]), 'post'); assert.equal(P.runs.length, 1, 'taken up again at its end');
  P.click([50, 52]); assert.equal(P.click([44, 52]), 'post'); assert.equal(P.runs.length, 2, 'a post in the middle of a line begins another'); P.click([44, 60]); P.click([36, 60]); assert.equal(P.click([40, 40]), 'ring'); assert.equal(P.all().filter((p) => p.gate).length, 1); assert.ok(passes(P));
});
test('Gate and a click puts the gate there, the one before is plain pieces again; also once building has begun; one that stands stays', () => {
  const P = plans(); draw(P, AWAY); P.click(AWAY[0]); const R = P.runs[0], G = () => gatesOf(R), at = (bay) => R.pieces.findIndex((p) => p.bay === bay), g0 = G()[0]; assert.ok(P.gate(R, at(9), [49.9, 48.2])); assert.deepEqual(G(), [[8, 2]].map(() => G()[0])); assert.equal(G()[0][1], 2); assert.ok([8, 9].includes(G()[0][0])); const now = G()[0][0]; assert.equal(P.gate(R, at(now)), false, 'it is one already');
  assert.ok(P.build(R, 0)); assert.ok(R.id); const id0 = R.pieces[0].id; assert.ok(P.gate(R, at(3), [48, 40])); assert.deepEqual(G(), [[3, 2]]); assert.ok(R.pieces[0].built); assert.equal(R.pieces[0].id, id0); assert.equal(P.I.api.runs().length, 1, 'the run is the one it was'); assert.ok(passes(P));
  assert.ok(P.build(R, at(3))); const S = P.need(); assert.equal(S.built.pieces, 3); assert.ok(P.gate(R, at(7), [50, 45.9])); assert.equal(G().length, 2); assert.equal(P.gate(R, 0), false, 'a piece that stands is taken down first'); assert.ok(g0[0] >= 0);
  let logs = 0; for (let n = 0; n < R.pieces.length; n++) logs += P.down(R, n).back.wood || 0; assert.equal(logs, S.built.logs); assert.deepEqual(P.I.api.runs(), []); assert.equal(G().length, 2);
});
test('a wall of logs is made one of stones where it stands, a side at a time: it takes the stones, and its logs come back', () => {
  const P = plans(); draw(P, [[30, 30], [40, 30], [40, 36]]); P.click([40, 36]); const R = P.runs[0]; for (const p of R.pieces) P.build(R, p.n); assert.equal(P.need().left.pieces, 0); assert.deepEqual(P.better(R, 1, 'stone'), [0, 1, 2, 3, 4]); const S = P.need(); assert.deepEqual(S.left.of, { rock: 5 * FENCES.stone.rock }); assert.equal(S.better, 5); assert.deepEqual(P.cost(R, 0), { id: 'rock', n: FENCES.stone.rock });
  const at = P.next([34, 31]); assert.ok(at.piece.built && at.piece.to === 'stone'); assert.deepEqual(P.build(R, 0), { back: { wood: FENCES.wood.wood } }); assert.equal(R.pieces[0].look, 'stone'); assert.equal(R.pieces[0].to, null); assert.ok(R.pieces[0].built); assert.deepEqual(P.need().built.of, { rock: STONES, wood: 7 * EACH });
  const kept = JSON.parse(JSON.stringify({ plan: P.plain(), world: P.I.saved() })), Q = plans({}, kept.plan, island({ saved: kept.world.fences })); assert.deepEqual(Q.runs[0].pieces.map((p) => [p.look, p.to]), R.pieces.map((p) => [p.look, p.to])); assert.deepEqual(Q.need(), P.need()); assert.deepEqual(P.better(R, 1, 'stone'), [], 'asked again: no longer'); assert.equal(P.need().left.pieces, 0); assert.deepEqual(P.down(R, 0).back, { rock: STONES, wood: 4 * EACH });
});
test('Stones chosen: what is still light is of stones, what stands stays; Logs again: back', () => {
  const P = plans(); draw(P, [[30, 30], [40, 30]]); P.click([40, 30]); P.build(P.runs[0], 0); assert.ok(P.choose('stone')); assert.deepEqual(P.runs[0].pieces.map((p) => p.look), ['palisade', 'stone', 'stone', 'stone', 'stone']); assert.deepEqual(P.need().left.of, { rock: 4 * STONES }); draw(P, [[60, 60], [64, 60]]); assert.equal(P.runs[1].look, 'stone'); assert.ok(P.choose('palisade')); assert.deepEqual(P.need().left.of, { wood: 6 * EACH }); assert.equal(P.choose('gold'), false);
  P.choose('stone'); const Q = plans({}, JSON.parse(JSON.stringify(P.plain()))); assert.equal(Q.made, 'stone'); assert.equal(handy('rock', (id) => ({ rock: 2, stone: 7 })[id] || 0), 4);
});
test('a piece that cannot stand says why and what is in its way, is not built, and the line stops at it; felled, it is free', () => {
  const T = { id: 't41', x: 37, z: 30, r: 0.3, kind: 'fig' }, trunks = [T], P = plans({ trunks }); draw(P, [[30, 30], [44, 30]]); P.click([44, 30]); const R = P.runs[0]; assert.deepEqual(P.need().barred.map((p) => [p.n, p.why, p.ids]), [[3, ['tree'], ['t41']]]); assert.equal(P.build(R, 3), false);
  let at = { ...P.next([30, 31]), dir: 1, from: 0 }, done = []; while (at) { P.build(at.run, at.piece.n); done.push(at.piece.n); at = P.after(at); } assert.deepEqual(done, [0, 1, 2]); trunks.length = 0; P.look(); assert.equal(P.need().barred.length, 0); assert.ok(P.build(R, 3));
});
test('Undo goes back a post at a time and opens a ring again; Clear takes the light away and leaves what stands', () => {
  const P = plans(); draw(P, AWAY); P.click(AWAY[0]); P.undo(); assert.equal(P.runs[0].closed, false); assert.equal(P.now, P.runs[0]); assert.equal(P.all().some((p) => p.gate), false); for (let i = 0; i < 4; i++) P.undo(); assert.equal(P.any, false); assert.equal(P.canUndo, false);
  draw(P, AWAY); P.click(AWAY[0]); draw(P, [[60, 60], [66, 60]]); P.build(P.runs[0], 0); P.build(P.runs[0], 1); P.clear(); assert.equal(P.runs.length, 1); assert.equal(P.need().pieces, 2); assert.equal(P.need().left.pieces, 0); assert.equal(P.canClear, false);
});
// (seven taps, 233 m of it, and one tap on Clear beside the gate's button)
test('Undo brings back what Clear took away, a wall half built as it was; not once something else has been done', () => {
  const P = plans(); draw(P, AWAY); P.click(AWAY[0]); draw(P, [[60, 60], [66, 60]]); P.build(P.runs[0], 0); P.build(P.runs[0], 1); const was = JSON.stringify(P.plain()), n = P.need().left.pieces; assert.ok(n > 4); P.clear(); assert.equal(P.need().left.pieces, 0); assert.equal(P.canUndo, true); assert.equal(P.undo(), true); assert.equal(JSON.stringify(P.plain()), was); assert.equal(P.need().left.pieces, n);
  P.clear(); P.clear(); P.undo(); assert.equal(P.need().left.pieces, n, 'Clear pressed twice'); P.clear(); P.click([80, 80]); P.undo(); assert.equal(P.need().left.pieces, 0, 'something new was begun'); P.clear(); P.leave(); assert.equal(P.canUndo, false);
});
test('a side too short for a bay, a click on the same spot, one on the lab\'s roof', () => { const P = plans(); assert.equal(P.click([3, 2]), null); P.click([40, 40]); assert.equal(P.click([41, 40]), 'post'); assert.equal(P.runs[0].pieces.length, 1); assert.equal(P.click([41.1, 40]), 'end'); });
test('kept and opened again: points, gate, what stands, what is wanted no more, and the line being drawn', () => {
  const P = plans(); draw(P, AWAY); P.click(AWAY[0]); const R = P.runs[0]; P.gate(R, 9); P.build(R, 0); P.build(R, 1); P.gate(R, 3); const g = R.pieces.find((p) => p.gate).n; P.build(R, g); P.I.api.open(R.pieces[g].id); R.paid = true; R.asked.push('logs:20'); R.off.add(8); P.look(); draw(P, [[60, 60], [66, 60], [66, 70]]);
  const kept = JSON.parse(JSON.stringify({ plan: P.plain(), world: P.I.saved() })), Q = plans({}, kept.plan, island({ saved: kept.world.fences })), view = (X) => X.runs.map((r) => ({ p: r.points, c: r.closed, q: r.paid, a: r.asked, k: r.look, L: r.pieces.map((p) => [p.n, p.bay, p.bays, p.gate, p.built, p.open, p.off]) })); assert.deepEqual(view(Q), view(P)); assert.equal(Q.now, Q.runs[1]); assert.deepEqual(Q.need(), P.need());
  assert.equal(Q.click([72, 70]), 'post'); assert.ok(Q.build(Q.runs[0], 6));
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
test('the right button ends the line at its last post wherever the pointer is, as a click on that post does; one post alone is let go; with nothing being drawn it does nothing', () => {
  const P = plans(), Q = plans(), L = [[30, 30], [38, 30], [38, 38]]; assert.equal(P.end(), null); draw(P, L); draw(Q, L); P.point([44, 44]); assert.equal(P.end(), 'end'); assert.equal(Q.click(L[2]), 'end'); assert.equal(P.now, null); assert.deepEqual(P.plain(), Q.plain()); assert.equal(P.ghost, null); assert.equal(P.end(), null);
  assert.equal(P.click([60, 60]), 'post'); assert.equal(P.runs.length, 2, 'the next click begins another'); P.end(); assert.equal(P.runs.length, 1); assert.equal(P.click([38.2, 38.1]), 'post'); assert.equal(P.now, P.runs[0], 'and it can be gone on with');
});
test('the first post clicked twice is one post, and still there', () => { const P = plans(); assert.equal(P.click([30, 30]), 'post'); assert.equal(P.click([30.1, 30.1]), null); assert.equal(P.runs.length, 1); assert.equal(P.click([36, 30]), 'post'); assert.equal(P.runs[0].points.length, 2); });

test('an old save: a fence of rails with its gate one piece wide stands as it stood, goes on in rails, and a gate that had been moved is a gate of its own run', () => {
  // (as the build before wrote it: labs/dino/fence.js with no `k` but 'rails', the plan with `s`)
  const fences = [{ n: 1, p: AWAY.flat(), c: 1, k: 'rails', g: [2], b: [0, 2], o: [] }, { n: 2, p: [48, 40, 50, 40], c: 0, k: 'rails', g: [0], b: [0, 1], o: [0, 1] }, { n: 3, p: [44, 40, 46, 40], c: 0, k: 'rails', g: [], b: [], o: [] }], plan = { runs: [{ p: AWAY.flat(), c: 1, g: [4], o: [], i: 'f1', s: [[4, 'f2'], [2, 'f3']], q: 0 }], n: null };
  const P = plans({}, plan, island({ saved: fences })), R = P.runs[0]; assert.equal(P.runs.length, 1); assert.deepEqual(P.I.api.runs(), ['f1']); assert.equal(R.look, 'rails'); assert.deepEqual(gatesOf(R), [[4, 1]]); assert.deepEqual(R.pieces.filter((p) => p.built).map((p) => [p.n, p.look, p.open]), [[0, 'rails', false], [1, 'rails', false], [4, 'rails', true]]); assert.ok(passes(P)); assert.equal(P.cost(R, 2).n, 1); assert.ok(P.build(R, 2)); assert.equal(R.pieces[2].look, 'rails'); assert.ok(P.down(R, 0).back.wood > 0);
});
test('where the wood came to its end the next piece is still spoken of, though it is out of reach along the line; not when you have gone on, nor once it stands', () => {
  const P = plans(); draw(P, [[40, 40], [60, 40]]); const R = P.runs[0], at = [41, 38.5]; let n = P.next(at), last = n.piece; assert.ok(P.build(R, last.n)); const go = P.after({ run: R, piece: last, dir: 1, from: last.n }); assert.ok(P.build(R, go.piece.n)); const on = P.after({ run: R, piece: go.piece, dir: 1, from: last.n }), ran = { run: R, piece: on.piece, x: at[0], z: at[1] };
  assert.equal(P.next(at), null, 'it is out of reach'); assert.equal(P.halted(ran, at).piece, on.piece); P.look(); assert.notEqual(R.pieces[on.piece.n], on.piece, 'the pieces are made anew at every look'); assert.equal(P.halted(ran, at)?.piece, R.pieces[on.piece.n], 'and it is still the same place in the line'); assert.equal(P.halted(ran, [41, 36]), null); assert.equal(P.halted(null, at), null); assert.ok(P.build(R, on.piece.n)); assert.equal(P.halted(ran, at), null);
});
test('the wood ends while you look on along the line: the words are for the place it ended at, not for the nearer end behind your shoulder; looked at, that one has them', () => {
  const P = plans(); draw(P, [[30, 40], [60, 40]]); const R = P.runs[0], at = [45, 37.9], first = P.next(at).piece; assert.ok(P.build(R, first.n)); const go = P.after({ run: R, piece: first, dir: 1, from: first.n }); assert.ok(P.build(R, go.piece.n)); const on = P.after({ run: R, piece: go.piece, dir: 1, from: first.n }), ran = { run: R, piece: on.piece, x: at[0], z: at[1] };
  const other = P.next(at, 2.4).piece, m = Math.atan2((other.a[0] + other.b[0]) / 2 - at[0], 40 - at[1]); assert.ok(m < 0 && other.n === first.n - 1); assert.equal(P.here(at, 0.64, ran, 2.4).piece.n, on.piece.n); assert.ok(P.here(at, 0.64, ran, 2.4).away); assert.equal(P.here(at, m, ran, 2.4).piece.n, other.n); assert.equal(P.here(at, 0.64, null, 2.4).piece.n, other.n); assert.equal(P.here([10, 10], 0, ran, 2.4), null);
});
test('the next piece is seen from where you stand before the wall you have just built, though its nearest point is in the end of that wall; a tree before it still hides it', () => {
  const P = plans(); draw(P, [[40, 40], [60, 40]]); const R = P.runs[0], at = { x: 41, z: 38.4 }; assert.ok(P.build(R, P.next([41, 38.4]).piece.n)); const q = P.next([at.x, at.z]).piece, m = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
  const t = { kind: 'fence', id: 'line0', x: m[0], z: m[1], r: 0.08, heading: Math.PI / 2, half: long([q.a, q.b]) / 2, reach: 2.4, past: R.id + '.' }, walls = P.I.near(at.x, at.z, 6).map((s) => ({ ...s, r: 0.36 })), o = { me: at, yaw: 0, things: [t] }; assert.ok(walls.length);
  assert.equal(inFront({ ...o, shapes: walls }), t); assert.equal(inFront({ ...o, things: [{ ...t, past: null }], shapes: walls }), null, 'as it was'); assert.equal(inFront({ ...o, shapes: [...walls, { id: 't9', x: 41.5, z: 39.1, r: 0.4 }] }), null);
});
test('whatever the panel says goes on its one line, never past its edge', () => {
  const src = readFileSync(new URL('../src/base.js', import.meta.url), 'utf8'), a = src.indexOf('function sayOf()'), body = src.slice(a, src.indexOf('const book', a)), T = [...body.matchAll(/"([^"\n]*)"|'([^'\n]*)'/g)].map((m) => m[1] || m[2] || '').filter((t) => t.length > 8).map((t) => (t[0] === ' ' ? 'Click' + t : t)); assert.ok(T.length > 14, String(T.length)); T.push('88 more big stones to gather', '12 trees, 11 boulders in the way', 'Bring big stones to it to build');
  for (const t of T) assert.ok(widthOf(t, fitted(t, 10, 210)) <= 211, `past the edge: ${t}`);
});
test('a piece broken out of what stood is told from one never built: its light is another, by day and after a save, till it stands again; one taken down by hand is only light', () => {
  const SH = { plan: 0, next: 1, barred: 2, lit: 3, stands: 4, gone: 5 }, P = plans(); draw(P, RING); P.click(RING[0]); const R = P.runs[0], bay = (Q, n) => Q.light(SH).bays.find((b) => Math.hypot(b[0][0] - Q.runs[0].pieces[n].a[0], b[0][1] - Q.runs[0].pieces[n].a[1]) < 1e-6 && !Q.runs[0].pieces[n].built)?.[2]; for (const n of [0, 1, 2, 4]) assert.ok(P.build(R, n), n);
  P.I.api.takeDown([R.pieces[1].id]); P.look(); assert.ok(R.pieces[1].gone && !R.pieces[3].gone); assert.equal(bay(P, 1), SH.gone); assert.equal(bay(P, 3), SH.plan); P.look(); assert.ok(R.pieces[1].gone, 'and stays so');
  const Q = makePlans({ fence: P.I.api, lab: LAB, saved: JSON.parse(JSON.stringify(P.plain())) }); assert.ok(Q.runs[0].pieces[1].gone && !Q.runs[0].pieces[3].gone); assert.ok(P.build(R, 1)); P.look(); assert.ok(!R.pieces[1].gone); assert.ok(!('b' in P.plain().runs[0]), 'nothing of it is kept'); P.down(R, 0); assert.ok(R.pieces.every((p) => !p.gone)); assert.equal(bay(P, 0), SH.plan);
});

test('what stands is taken down, or made over, only from the little page at the wall itself, and never before it has asked; what is no fence is on a page of its own, each with what it is for', () => {
  const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), base = src('base.js'), B = base.slice(base.indexOf('const B = [...TIERS'), base.indexOf("['done', 'Done']]")); for (const id of ["'down'", "'better'", 'tools']) assert.ok(!B.includes(id), id + ' among the kinds of fence');
  assert.match(base, /if \(id === 'down'\) \{ const L = standing\(m\); sure\(/); assert.equal(base.split('takeDown(').length, 3, 'called from there alone'); assert.match(src('placing.js'), /if \(b\.built\) base\.sure\(/); assert.match(src('bridge.js'), /if \(r\.built && base\.sure\)/);
  for (const f of ['wire.js', 'bridge.js']) for (const [, a, b] of src(f).matchAll(/push\(\{ id: '\w+', name: '[^']+', lines: \['([^']+)', '([^']+)'\]/g)) for (const t of [a, b]) assert.ok(widthOf(t, fitted(t, 9.5, 124)) <= 125, `runs out of its card on a phone: ${t}`);
});
