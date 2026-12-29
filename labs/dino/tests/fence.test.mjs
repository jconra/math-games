// The fence on the island (fence.js, fencing.js, walk.js): where the pieces stand against the plan's own sums, which can stand and why not, what is built and saved and opened
// again, and what it is to someone on foot. (What it is to the animals: labs/ecosystem-rt/tests/fence.test.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { fence, postsAlong, sides } from '../../holo-ui/logic.js?v=9';
import { LOOK, LOOKS, LIGHT, railsFor, GATE, GROUND, piecesOf, canStand, makeFences, solids, bars, leafEnd, leavesOf, sweeps, lookOf, postOf, turnOf, STRONG, strongOf } from '../fence.js?v=7';
import { makeFencing } from '../fencing.js?v=10';
import { things, step, BODY } from '../walk.js?v=6';
import { makeStore } from '../gather.js?v=5';
import { BUILT, DIALS, setTier } from '../dials.js?v=7';
import { readFileSync } from 'node:fs';

const RING = [[0, 0], [11, 0], [13.4, 9], [2, 12.2]], LINE = [[0, 0], [7, 0], [7, 5.5]];
const flat = (o = {}) => ({ heightAt: () => 5, depthAt: () => 0, around: () => ({}), lab: null, half: 2000, ...o });

test('the posts stand post for post where the plan in light has them, and there are as many as its sums say', () => {
  for (const [points, closed] of [[LINE, false], [RING, true], [[[0, 0], [1.2, 0]], false], [[[0, 0], [4, 0]], true], [[[3, 3], [3, 3.01], [9, 3]], false], [[[0, 0], [2, 0], [2, 2]], true]]) {
    const { posts, pieces } = piecesOf({ points, closed }), sums = fence(points, closed); assert.equal(posts.length, sums.posts, JSON.stringify(points)); assert.equal(pieces.length * 3, sums.rails);
    const light = sides(points, closed).filter((s) => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) >= 0.05).flatMap((s) => postsAlong(s)); for (const q of light) assert.ok(posts.some((w) => Math.hypot(w[0] - q[0], w[1] - q[1]) < 0.05)); for (const w of posts) assert.ok(light.some((q) => Math.hypot(w[0] - q[0], w[1] - q[1]) < 1e-9));
    for (const [i, q] of pieces.entries()) { assert.equal(q.n, i); assert.ok(Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) <= 2 + 1e-6); if (i) assert.equal(q.pa, pieces[i - 1].pb); } if (closed && points.length > 2) assert.equal(pieces[pieces.length - 1].pb, 0);
  }
  assert.deepEqual(piecesOf({ points: LINE, gates: [2] }).pieces.filter((q) => q.gate).map((q) => q.n), [2]); assert.deepEqual(piecesOf({ points: [[1, 1]] }).pieces, []); assert.equal(LOOK, 'palisade'); assert.equal(LOOKS[LOOK].tier, 'wood'); assert.ok(LOOKS[LOOK].tall > 2, 'nobody sees over it');
});

test('a piece says whether it can stand, and why not, and what is in its way', () => {
  const q = { a: [0, 0], b: [2, 0] }, has = (o) => canStand(q, flat(o));
  assert.deepEqual(has({}), { ok: true, why: [], ids: [], stumps: [] });
  assert.deepEqual(has({ depthAt: (x) => (x > 1 ? GROUND.knee + 0.01 : 0) }).why, ['water']); assert.ok(has({ depthAt: () => GROUND.knee }).ok);
  assert.deepEqual(has({ heightAt: (x) => x * 1.4 }).why, ['cliff']); assert.ok(has({ heightAt: (x) => x * 1.1 }).ok); assert.deepEqual(has({ heightAt: (x) => (x > 1.2 ? 1.5 : 0) }).why, ['cliff']);
  const w = LOOKS[LOOK].half + GROUND.clear, one = (o) => () => ({ trunks: [], boulders: [], stumps: [], ...o });
  assert.deepEqual(has({ around: one({ trunks: [{ id: 't7', x: 1, z: 0.4, r: 0.4 - w + 0.01 }, { id: 't8', x: 1, z: -0.8, r: 0.3 }] }) }), { ok: false, why: ['tree'], ids: ['t7'], stumps: [] });
  assert.deepEqual(has({ around: one({ boulders: [{ id: 'r3', x: 2.5, z: 0.5, r: 1 }], trunks: [{ id: 't1', x: 0.2, z: 0, r: 0.1 }] }) }), { ok: false, why: ['tree', 'boulder'], ids: ['t1', 'r3'], stumps: [] });
  assert.deepEqual(has({ around: one({ stumps: [{ id: 't9', x: 1, z: 0, r: 0.3 }] }) }), { ok: true, why: [], ids: [], stumps: ['t9'] });
  assert.deepEqual(has({ lab: { x: 1, z: 12, r: 12.5 } }).why, ['lab']); assert.ok(has({ lab: { x: 1, z: 13, r: 12.5 } }).ok); assert.deepEqual(has({ half: 1.5 }).why, ['edge']);
  for (const look of Object.keys(LOOKS)) assert.ok(canStand({ a: [0, 12.68], b: [0.4, 14.6] }, flat({ lab: { x: 0, z: 0, r: 12.5 } }), look).ok, look + ': a wall however thick ends at the lab\'s own');
});

test('pieces go up in any order, a few at a time, and come down again; a gate opens only when it stands', () => {
  const F = makeFences(), r = F.lay({ points: RING, closed: true, gates: [2] }), n = r.pieces.length; assert.equal(r.id, 'f1'); assert.ok(!F.runs.get('f1').pieces.some((q) => q.built));
  assert.deepEqual(F.build(['f1.4', 'f1.0', 'f1.4', 'f1.99', 'f7.1']).map((q) => q.id), ['f1.4', 'f1.0']); assert.equal(F.swing('f1.2', 1), null); assert.equal(F.build(['f1.2']).length, 1); assert.equal(F.swing('f1.0', 1), null); assert.equal(F.swing('f1.2', -3).open, -1); assert.equal(F.swing('f1.2', -1), null);
  assert.equal(F.forget('f1'), false); assert.deepEqual(F.takeDown(['f1.2', 'f1.3']).map((q) => q.id), ['f1.2']); assert.equal(F.piece('f1.2').open, 0); F.takeDown(['f1.0', 'f1.4']); assert.ok(F.forget('f1')); assert.equal(F.runs.size, 0); assert.equal(F.lay({ points: LINE }).id, 'f2'); assert.equal(F.lay({ points: [[0, 0]] }), null); assert.equal(F.lay({ points: [[0, NaN], [1, 1]] }), null); assert.ok(n > 10);
});

test('all of it is saved and comes back the same, and what makes no sense is left out', () => {
  const F = makeFences(), a = F.lay({ points: RING, closed: true, gates: [2, 9], look: 'palisade' }), b = F.lay({ points: LINE, look: 'wattle' }); F.build([0, 1, 2, 5, 6, 9, 12].map((n) => a.id + '.' + n)); F.build([b.id + '.3']); F.swing(a.id + '.9', 1); F.swing(a.id + '.2', -1);
  const kept = JSON.parse(JSON.stringify(F.saved())), G = makeFences({ saved: kept }), bare = (S) => [...S.runs.values()].map((r) => [r.id, r.look, r.closed, r.pieces.map((q) => [q.id, q.a, q.b, q.gate, q.built, q.open])]); assert.deepEqual(bare(G), bare(F)); assert.deepEqual(G.saved(), kept); assert.equal(G.lay({ points: LINE }).id, 'f3'); assert.ok(JSON.stringify(kept).length < 330);
  for (const bad of [null, undefined, 7, 'x', {}, [null], [{ n: 1 }], [{ n: 1, p: [0, 0] }], [{ n: 1, p: [0, 0, 'a', 1] }], [{ n: -1, p: [0, 0, 4, 0] }], [{ n: 1.5, p: [0, 0, 4, 0] }]]) assert.equal(makeFences({ saved: bad }).runs.size, 0, JSON.stringify(bad));
  const odd = makeFences({ saved: [{ n: 3, p: [0, 0, 4, 0], k: 'gold', b: [0, 1e9], o: [0, 1, 55, 1] }, { n: 3, p: [0, 0, 9, 0] }] }); assert.equal(odd.runs.size, 1); assert.equal(odd.runs.get('f3').look, LOOK); assert.ok(odd.runs.get('f3').pieces.every((q) => q.built && !q.open));
});

// (the page's side with a made island under it: no picture is asked for in a test, so its drawing is one that never comes)
const side = (saved = null, told = []) => { const F = makeFencing({ L: { world: 4000 }, saved, near: () => ({ trunks: [{ id: 't2', x: 3, z: 0, r: 0.3 }, { id: 't5', x: 5, z: 0, r: 0.3, young: true }], fallen: [{ id: 't6', x: 9, z: 0, r: 0.3, heading: 0, half: 4 }], boulders: [], pieces: [], stumps: [{ id: 't5', x: 5, z: 0, r: 0.3 }] }), heightAt: (x) => 10 + x * 0.1, waterDepthAt: () => 0, post: (m) => told.push(m), draw: () => new Promise(() => {}) }); return F; };
test('a page plans, lays and builds; the run is told of what changed, once it has begun; and the saved lump of an island with no fence is as it was', () => {
  const told = [], F = side(null, told), A = F.api; assert.deepEqual(F.saved(), {}); assert.equal(F.starts(), null); F.began(); assert.equal(told.length, 0); assert.deepEqual(A.runs(), []);
  const P = A.plan({ points: [[0, 0], [12, 0]] }); assert.deepEqual(P.pieces.map((q) => [q.ok, q.why, q.ids, q.stumps]), [[true, [], [], []], [false, ['tree'], ['t2'], []], [true, [], [], ['t5']], [true, [], [], []], [false, ['tree'], ['t6'], []], [true, [], [], []]].map((q, i) => (i === 4 ? q : q))); assert.deepEqual(P.posts[2], [4, 10.4, 0]); assert.deepEqual(F.saved(), {});
  const id = A.lay({ points: [[0, 0], [12, 0]], gates: [3] }); assert.equal(told.length, 0); assert.deepEqual(A.build([id + '.0', id + '.3']), ['f1.0', 'f1.3']); assert.deepEqual(told.pop(), { type: 'fence', put: [['f1.0', 0, 0, 2, 0, LOOKS[LOOK].half, false], ['f1.3', 6, 0, 8, 0, GATE.post, false]], take: [] });
  assert.ok(A.open('f1.3', [7, 2])); const m = told.pop(); assert.deepEqual(m.take, ['f1.3']); assert.equal(m.put.length, 4); assert.ok(m.put.find((s) => s[0] === 'f1.3')[6], 'the way through keeps the gate\'s own name'); assert.ok(m.put.find((s) => s[0] === 'f1.3l')[4] < -1.9, 'it swings away from who opens it'); assert.equal(A.open('f1.3', [7, 2]), false); assert.ok(A.shut('f1.3')); assert.equal(told.pop().put.length, 1);
  assert.deepEqual(A.takeDown([id + '.0']), ['f1.0']); assert.deepEqual(told.pop(), { type: 'fence', put: [], take: ['f1.0'] }); assert.ok(A.run(id).pieces[3].built && !A.run(id).pieces[0].built);
  // (another run begins with what stands in its settings, and is told of nothing twice; what is built before it is there waits)
  assert.equal(F.starts().length, 1); A.build([id + '.5']); assert.equal(told.length, 0); F.began(); assert.deepEqual(told.pop().put.map((s) => s[0]), ['f1.5']);
  const again = side(JSON.parse(JSON.stringify(F.saved())).fences); assert.deepEqual(again.api.run(id), A.run(id)); assert.equal(again.starts().length, 2);
});

// (the game's maker, 2026-12-28: "I think the fence sections should have a health, so if they get attacked too much and not repaired then they can fail.")
test('a piece that stands has a health by what it is made of: claws take of it, mending gives it back, it is saved with the piece, and a piece taken down, broken or made over begins whole', () => {
  assert.ok(STRONG.stone >= 3 * STRONG.wood && STRONG.metal > STRONG.stone); const F = makeFences(), r = F.lay({ points: LINE, gates: [2], look: 'stone' }), [a, b, g] = r.pieces.map((q) => q.id); F.remake([b], 'palisade'); assert.equal(F.hurt(a, 5), null, 'nothing is taken of what does not stand'); F.build([a, b, g]);
  assert.deepEqual([a, b, g].map((id) => strongOf(F.piece(id))), [STRONG.stone, STRONG.wood, STRONG.wood], 'the gate of a stone wall is of logs'); assert.equal(F.hurt(b, 12).hurt, 12); assert.equal(F.hurt(b, -5).hurt, 7); assert.equal(F.hurt(a, 40).hurt, 40); assert.equal(F.hurt(g, -3), null); assert.equal(F.hurt('f9.9', 3), null);
  const kept = JSON.parse(JSON.stringify(F.saved())), G = makeFences({ saved: kept }); assert.deepEqual(kept[0].h, [0, 40, 1, 7]); assert.deepEqual([a, b, g].map((id) => G.piece(id).hurt), [40, 7, 0]); assert.deepEqual(G.saved(), kept);
  const old = structuredClone(kept); delete old[0].h; assert.ok(makeFences({ saved: old }).runs.get('f1').pieces.every((q) => q.hurt === 0), 'an old save is whole'); old[0].h = [0, 1e9, 1, 'x', 3, 9, 77, 2]; const odd = makeFences({ saved: old }); assert.equal(odd.piece(a).hurt, STRONG.stone - 1, 'never opened as fallen'); assert.equal(odd.piece(b).hurt, 0); assert.equal(odd.piece('f1.3').hurt, 0);
  assert.equal(F.hurt(b, 99).hurt, STRONG.wood); F.takeDown([b]); F.build([b]); assert.equal(F.piece(b).hurt, 0); F.hurt(g, 9); F.remake([a], 'iron'); assert.equal(F.piece(a).hurt, 0); assert.ok(!('h' in makeFences({ saved: kept.map(({ h, ...q }) => q) }).saved()[0]));
});
test('the page is told what is left of a piece, by any of its parts\' names, and the run which are worn: only those, once more when they are whole again, and all of them as it begins', () => {
  const told = [], F = side(null, told), A = F.api; A.lay({ points: [[0, 0], [12, 0]], gates: [3] }); F.starts(); F.began(); A.build(['f1.0', 'f1.3']); told.length = 0; assert.equal(A.wall('f1.0').left, STRONG.wood); assert.equal(A.run('f1').pieces[1].left, undefined);
  assert.deepEqual(A.hurt('f1.0', 6), { id: 'f1.0', left: STRONG.wood - 6, of: STRONG.wood }); assert.deepEqual(told, [{ type: 'mind', worn: [['f1.0', 6 / STRONG.wood]] }]); assert.equal(A.hurt('f1.3l', 3).id, 'f1.3'); assert.equal(A.hurt('f1.1', 3), null); told.length = 0; assert.equal(A.hurt('f1.0', -6).left, STRONG.wood); assert.deepEqual(told.pop().worn, [['f1.0', 0]]);
  A.build(['f1.5']); assert.ok(told.every((m) => m.type !== 'mind')); told.length = 0; const again = side(JSON.parse(JSON.stringify(F.saved())).fences, told); again.starts(); again.began(); assert.deepEqual(told, [{ type: 'mind', worn: [['f1.3', 3 / STRONG.wood]] }]); told.length = 0; again.api.takeDown(['f1.3']); assert.deepEqual(told.find((m) => m.type === 'mind').worn, [['f1.3', 0]]);
});

test('a save from before there were fences opens, and its own lump never changes', () => { const old = { v: 1, land: 'dino-island-seed7', trees: [3587, 0.2], bushes: [], rocks: [9] }, S = makeStore({ land: old.land, saved: { ...old, fences: [{ n: 1, p: [0, 0, 4, 0], b: [0, 2] }] } }); assert.equal(S.refused, ''); assert.deepEqual(S.saved(), old); assert.equal(makeFences({ saved: old.fences }).runs.size, 0); });

const walkTo = (S, x, z, tx, tz, n = 400) => { for (let i = 0; i < n; i++) { const l = Math.hypot(tx - x, tz - z); if (l < 0.05) break; const k = Math.min(l, 1.6 / 30) / l, r = step(x, z, (tx - x) * k, (tz - z) * k, S); x = r[0]; z = r[1]; } return [x, z]; };
test('someone on foot slides along a built piece and never through it; through an open gate, not a shut one; and nothing is changed where no fence stands', () => {
  for (const look of Object.keys(LOOKS)) {
    const F = makeFences(), r = F.lay({ points: [[0, 0], [12, 0]], gates: [2], look }), S = () => things({ fences: r.pieces.filter((q) => q.built).flatMap((q) => bars(q, () => 5)) }); F.build(r.pieces.map((q) => q.id));
    const w = LOOKS[look].half + BODY; assert.ok(walkTo(S(), 2.6, 2, 2.6, -3)[1] >= w - 0.02, look); const slid = walkTo(S(), 2.6, 2, 9, -3); assert.ok(slid[0] > 8.4 && slid[1] >= w - 0.02, look + ' slides ' + slid); assert.ok(walkTo(S(), 5, 2, 5, -3)[1] > 0, look + ': shut');
    F.swing(r.id + '.2', 1); assert.ok(walkTo(S(), 5, -2, 5, 3)[1] > 2.9, look + ': open'); F.swing(r.id + '.2', 0); F.takeDown([r.id + '.4']); assert.ok(walkTo(S(), 9, 2, 9, -3)[1] < -2.9, look + ': down'); for (const s of S()) assert.ok(Math.abs(s.top - 5 - LOOKS[look].tall) < 1e-9);
  }
  const some = { trunks: [{ x: 1, z: 1, r: 0.3 }], animals: [], stumps: [{ x: 3, z: 1, r: 0.3, top: 1 }] }; assert.deepEqual(things({ ...some, fences: [] }), things(some));
});

test('a gate\'s leaf hangs on its first post, and what is solid of it is where it is drawn', () => {
  const q = { a: [0, 0], b: [2, 0], id: 'f1.0', gate: true, open: 1, run: { look: 'rails' } }, e = leafEnd(q, turnOf(q)); assert.ok(Math.abs(Math.hypot(...e) - 2) < 1e-9 && e[1] > 1.9); assert.deepEqual(solids(q).map((s) => s[0]), ['f1.0a', 'f1.0b', 'f1.0l', 'f1.0']); assert.equal(bars(q, () => 0).length, 3); assert.equal(bars({ ...q, open: 0 }, () => 0, 0.4).length, 3, 'part of the way round it is where it is');
  assert.equal(bars({ ...q, open: 0 }, () => 0).length, 1); assert.deepEqual(solids({ ...q, open: 0 }), [['f1.0', 0, 0, 2, 0, GATE.post, false]]);
});

test('its two dials turn with the island\'s qualities', () => { for (const [k, d] of Object.entries(BUILT)) { assert.ok(!DIALS[k] && d.about && d.steps.length === d.values.length, k); setTier('potato'); assert.equal(d.step, 0); setTier('gaming'); assert.equal(d.step, d.steps.length - 1); setTier('normal'); } });

test('a saved fence is laid a piece at a time as its island loads, and what was built or taken down meanwhile comes out right', async () => {
  const one = makeFences(), r = one.lay({ points: [[0, 0], [20, 0]] }); one.build(r.pieces.filter((q) => q.n !== 9).map((q) => q.id)); const saved = JSON.parse(JSON.stringify(one.saved()));
  const stands = new Set(), recs = new Map(), log = []; let near = 4; const W = { recs, stand(p) { if (recs.has(p)) return; recs.set(p, 1); stands.add(p.id); log.push('p'); }, fall(p) { recs.delete(p); stands.delete(p.id); }, update(dt, eye, most) { assert.deepEqual([dt, most], [0, 1]); if (near) near--; log.push('n'); return near; }, setFine() {}, setFull() {}, turn: () => 0 };
  const F = makeFencing({ L: { world: 4000 }, saved, near: () => ({ trunks: [], fallen: [], boulders: [], pieces: [], stumps: [] }), heightAt: () => 5, waterDepthAt: () => 0, post() {}, draw: async () => W, onTrouble: (t) => assert.fail(t) });
  await F.begin({ eye: {}, breathe: async () => { log.push('.'); if (log.filter((q) => q === '.').length === 3) { assert.equal(F.drawing, null); F.api.takeDown(['f1.0']); F.api.build(['f1.9']); } } });
  assert.deepEqual([...stands].sort(), ['f1.1', 'f1.2', 'f1.3', 'f1.4', 'f1.5', 'f1.6', 'f1.7', 'f1.8', 'f1.9'].sort()); assert.ok(!/pp|nn/.test(log.join('').slice(0, 24)), 'a breath after each: ' + log.join('')); assert.equal(near, 0);
});

test('the rails are where the plan in light has them, and follow the fence\'s height', () => {
  const m = readFileSync(new URL('../../holo-ui/plan.js', import.meta.url), 'utf8').match(/const UP = ([\d.]+), RAILS = (\[[^\]]+\])/); assert.ok(m, 'plan.js says it another way now'); assert.deepEqual([+m[1], JSON.parse(m[2])], [LIGHT.tall, LIGHT.rails]);
assert.deepEqual(railsFor(LIGHT.tall), LIGHT.rails);
  for (const t of [1, 1.25, 1.5, 1.8, 2.2, 3]) { const r = railsFor(t), gaps = r.slice(1).map((h, i) => h - r[i]); assert.ok(r.at(-1) < t && r.at(-1) > t * 0.85, `the top rail of a fence ${t} m tall is at ${r.at(-1)}`); assert.ok(Math.max(r[0], ...gaps) < 0.5 && Math.min(...gaps) > 0.25, `rails of ${t}: ${r}`); }
});

const WIDE = { points: [[0, 0], [12, 0]], gates: [[2, 2]] };
test('a gate two pieces wide is one piece over two bays, with no post in its middle and two leaves that meet there; where a side has no room for it, it is a gate of one', () => {
  const { posts, pieces } = piecesOf(WIDE); assert.deepEqual(pieces.map((p) => [p.n, p.bay, p.bays, p.gate]), [[0, 0, 1, false], [1, 1, 1, false], [2, 2, 2, true], [3, 4, 1, false], [4, 5, 1, false]]); assert.equal(posts.length, 6); assert.deepEqual([pieces[2].a, pieces[2].b], [[4, 0], [8, 0]]);
  assert.deepEqual(piecesOf({ ...WIDE, gates: [[5, 2]] }).pieces.at(-1), { ...piecesOf({ ...WIDE, gates: [5] }).pieces.at(-1) }, 'at the end of a side'); assert.equal(GATE.bays, 2); const q = { ...pieces[2], id: 'f1.2', run: { look: LOOK }, open: 1 };
  assert.deepEqual(leavesOf(q, 0).map((l) => l[1].map((v) => +v.toFixed(6) + 0)), [[6, 0], [6, 0]], 'shut, they meet'); for (const [h, e] of leavesOf(q, turnOf(q))) { assert.ok(Math.abs(Math.hypot(e[0] - h[0], e[1] - h[1]) - 2) < 1e-9); assert.ok(e[1] > 1.9, 'both to the same side'); }
  assert.deepEqual(solids(q).map((s) => s[0]), ['f1.2a', 'f1.2b', 'f1.2l', 'f1.2m', 'f1.2']); assert.equal(bars(q, () => 0).length, 4); assert.deepEqual(solids({ ...q, open: 0 }), [['f1.2', 4, 0, 8, 0, GATE.stout, false]]);
  // the biggest animal there is goes through it (labs/ecosystem-rt/world.js CLS: 1.25 to a side), post to post and leaf to leaf
  const free = 4 - 2 * postOf(q), leaves = leavesOf(q, turnOf(q)).map((l) => l[1][0]); assert.ok(free > 2.5 && leaves[1] - leaves[0] > 2.5, `${free} between the posts, ${leaves[1] - leaves[0]} between the leaves`);
});
test('a wide gate, its leaf open, and a piece made of something else are saved and come back; and a gate is moved with the rest standing as it stood', () => {
  const F = makeFences(), r = F.lay(WIDE); F.build(['f1.0', 'f1.2', 'f1.5']); F.swing('f1.2', -1); assert.deepEqual(F.remake(['f1.0', 'f1.1', 'f1.0'], 'stone').map((p) => p.id), ['f1.0', 'f1.1']); const kept = JSON.parse(JSON.stringify(F.saved())), G = makeFences({ saved: kept }), bare = (S) => S.runs.get('f1').pieces.map((p) => [p.id, p.bay, p.bays, p.gate, p.built, p.open, lookOf(p)]); assert.deepEqual(bare(G), bare(F)); assert.deepEqual(G.saved(), kept); assert.deepEqual(kept[0].w, [2]);
  assert.equal(F.regate('f1', [[3, 2]]), false, 'the gate stands'); const first = r.pieces[0]; F.takeDown(['f1.2']); assert.equal(F.regate('f1', [[3, 2]]), true); assert.deepEqual(r.pieces.map((p) => [p.id, p.bays, p.gate, p.built]), [['f1.0', 1, false, true], ['f1.1', 1, false, false], ['f1.2', 1, false, false], ['f1.3', 2, true, false], ['f1.5', 1, false, true]]); assert.equal(r.pieces[0], first); assert.equal(F.piece('f1.4'), null); assert.equal(lookOf(r.pieces[1]), 'stone');
  // (a save from before there were wide gates says nothing of them, and opens as it was)
  assert.deepEqual(makeFences({ saved: [{ n: 1, p: [0, 0, 8, 0], c: 0, k: 'rails', g: [1], b: [0, 4], o: [1, 1] }] }).runs.get('f1').pieces.map((p) => [p.bays, p.gate, p.built, p.open, lookOf(p)]), [[1, false, true, 0, 'rails'], [1, true, true, 1, 'rails'], [1, false, true, 0, 'rails'], [1, false, true, 0, 'rails']]);
});
test('who is in the way of a gate\'s leaves: in the doorway and where they swing through, not outside it', () => {
  const q = { ...piecesOf(WIDE).pieces[2], id: 'f1.2', run: { look: LOOK }, open: 1 }, w = GATE.wide; assert.ok(sweeps(q, w, 0, 6, 0)); assert.ok(sweeps(q, w, 0, 5, 1.2)); assert.ok(!sweeps(q, w, 0, 6, 3.1)); assert.ok(!sweeps(q, w, 0, 6, -0.8), 'on the side they do not swing to'); assert.ok(sweeps(q, w, 0, 6, -0.8, 1.25), 'but a big animal there is'); assert.ok(!sweeps(q, 0, -w, 5, 1.2));
});
test('a leaf that swings stops before whoever stands in its way, and goes on when they have gone', async () => {
  let who = []; const recs = new Map(), W = { recs, turn: () => 1, stand(p) { recs.set(p, 1); }, fall() {}, swing() {}, setFine() {}, setFull() {} }, F = makeFencing({ L: { world: 4000 }, near: () => ({ trunks: [], fallen: [], boulders: [], pieces: [], stumps: [] }), heightAt: () => 5, waterDepthAt: () => 0, post() {}, draw: async () => W }); const id = F.api.lay(WIDE); F.api.build([id + '.2']); await F.begin(); const p = [...recs.keys()][0];
  assert.equal(W.held(p, 1, 0.9), false, 'nobody asked'); F.api.bodies = () => who; assert.equal(W.held(p, 1, 0.9), false); who = [[5, 1.6, 0.35]]; assert.equal(W.held(p, 1.1, 0.9), true); assert.equal(F.api.inWay(id + '.2', 0, 5, 1.2), true); assert.equal(F.api.inWay(id + '.2', 0, 5, -3), false);
});
test('a piece does not go up through what is built there, and stands beside it', () => {
  const land = { heightAt: () => 5, depthAt: () => 0, half: 100, around: () => ({ trunks: [], boulders: [], stumps: [], built: [{ x: 4, z: 0.9, r: 0.2, heading: Math.PI / 2, half: 1.5, top: 7 }] }) };
  assert.deepEqual(canStand({ a: [4, 0], b: [4, 2] }, land), { ok: false, why: ['building'], ids: [], stumps: [] }); assert.ok(!canStand({ a: [2, 0], b: [4, 1.6] }, land).ok); assert.ok(canStand({ a: [2, 0], b: [4, 0] }, land).ok);
});
