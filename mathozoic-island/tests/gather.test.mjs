// The rules of gathering (src/reach.js, rules.js): what the one sign is for, what each thing gives, which way a tree is sent, where your partner stands; and what the save
// keeps of it (src/save.js, labs/dino/gather.js).
import test from 'node:test'; import { readFileSync } from 'node:fs'; import assert from 'node:assert/strict';
import { inFront, sideOf, woodOf, rocksOf, stonesOf, berriesOf, swingsBy, tooThick, fallWay, inLane, watchFrom, roundTo, offBoots, SEE } from '../src/reach.js';
import { RULES } from '../src/rules.js'; import { tidy } from '../src/save.js';
import { store, fits, add, count } from '../../labs/holo-ui/logic.js?v=9'; import { makeStore } from '../../labs/dino/gather.js?v=6';
import { deal, answer, fix } from '../../mathwood-valley/src/math/gathering.js';
const me = { x: 0, z: 0 }, tree = (x, z, r = 0.3, id = 't1') => ({ kind: 'tree', id, x, z, r, height: 15 }), seed = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

test('the sign is for what is in reach and in view, and for one thing only', () => {
  const near = tree(0, 1.5), far = tree(0, 4, 0.3, 't2'), behind = tree(0, -1.2, 0.3, 't3'); assert.equal(inFront({ me, yaw: 0, things: [far, near, behind] }), near); assert.equal(inFront({ me, yaw: Math.PI, things: [far, near, behind] }), behind);
  assert.equal(inFront({ me, yaw: 0, things: [far, behind] }), null); assert.equal(inFront({ me, yaw: 0, things: [] }), null); near2(sideOf(near, 0, 0)[0], 1.2);
});
const near2 = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, a + ' is not ' + b);
test('not a thing on the far side of another: a trunk in the way hides it', () => {
  const bush = { kind: 'berries', id: 'b1', x: 0, z: 2, r: 0.7 }, trunk = { x: 0, z: 0.8, r: 0.25 }; assert.equal(inFront({ me, yaw: 0, things: [bush] }), bush); assert.equal(inFront({ me, yaw: 0, things: [bush], shapes: [trunk] }), null);
  assert.equal(inFront({ me, yaw: 0, things: [bush], shapes: [{ x: 0, z: 2, r: 0.7 }] }), bush, 'its own shape is not in its way');
  const horned = { kind: 'animal', id: 7, x: 0, z: 3.2, r: 0.9, reach: 3 }, face = { x: 0, z: 1.3, r: 0.45, heading: 0, half: 0.4, face: true }; assert.equal(inFront({ me, yaw: 0, things: [horned], shapes: [{ x: 0, z: 3.2, r: 0.9 }, face] }), horned, 'nor its own head, when it faces you'); assert.equal(inFront({ me, yaw: 0, things: [horned], shapes: [{ ...face, face: false }] }), null);
});
test('between two things nearly as near it does not flicker: the one that has the sign keeps it till the other is clearly nearer', () => {
  const a = tree(-0.6, 1.3, 0.3, 'a'), b = tree(0.6, 1.3, 0.3, 'b'); let was = null, changes = 0; for (let i = 0; i < 200; i++) { const t = inFront({ me: { x: 0.02 * Math.sin(i), z: 0 }, yaw: 0.03 * Math.sin(i * 1.7), things: [a, b], was }); if (was && t.id !== was.id) changes++; was = t; } assert.equal(changes, 0);
  let x = -0.6; was = inFront({ me: { x, z: 0 }, yaw: 0, things: [a, b] }); assert.equal(was, a); for (; x < 0.6; x += 0.02) was = inFront({ me: { x, z: 0 }, yaw: 0, things: [a, b], was }); assert.equal(was, b);
  // (what was put down this moment comes after whatever else is here; alone it is picked up at once)
  { const t = tree(0, 1.5), heap = { kind: 'heap', id: 'h', x: 0.1, z: 0.9, r: 0.25 }; assert.equal(inFront({ me, yaw: 0, things: [t, heap] }), heap); const fresh = { ...heap, last: 3 }; assert.equal(inFront({ me, yaw: 0, things: [t, fresh] }), t); assert.equal(inFront({ me, yaw: 0, things: [fresh] }), fresh); }
  // your own animal came along to the bush: the bush has the sign, wherever by you the animal stands and also when it stands in the bush; looked at, away from the bush, the animal has it; a sign that only tells is not before it
  { const own = { kind: 'yours', id: 'a', beast: 5, x: 1.9, z: 0.6, r: 1.35, heading: 0, half: 1.9, reach: 3.6, last: 0.3, heels: 1.4, use: true }, b = { kind: 'berries', id: 'b1', x: -0.5, z: 1, r: 0.45, reach: 1.1 }, L = [own, b]; for (const yaw of [-0.9, -0.4, 0, 0.4]) assert.equal(inFront({ me, yaw, things: L, was: own }), b, String(yaw)); assert.equal(inFront({ me, yaw: 1.5, things: L, was: b }), own); assert.equal(inFront({ me, yaw: 0, things: [own, { ...b, last: 1.3 }], was: null }), own);
    const body = { id: 'm5', beast: 5, x: 0, z: 1.7, r: 0.95, heading: 1.57, half: 1.6 }, far = { ...b, x: 0, z: 1.45 }; assert.equal(inFront({ me, yaw: 0, things: [far], shapes: [body] }), far, 'it stands in the bush'); assert.equal(inFront({ me, yaw: 0, things: [{ ...far, kind: 'tree' }], shapes: [body] }), null, 'no axe is swung past it'); assert.equal(inFront({ me, yaw: 0, things: [far], shapes: [{ ...body, beast: undefined }] }), null, 'a boulder hides it'); }
  const edge = tree(0, SEE.reach + 0.3 + 0.1); assert.equal(inFront({ me, yaw: 0, things: [edge] }), null); assert.equal(inFront({ me, yaw: 0, things: [edge], was: edge }), edge);
});
test('what a thing gives is by its own size: a thin tree 3, the thickest 12; a bush a handful or two; a boulder big stones by its size and a few small ones', () => {
  assert.equal(woodOf(0.1), 3); assert.equal(woodOf(1.2), 12); let last = 0; for (let r = 0.1; r < 1.3; r += 0.05) { const n = woodOf(r); assert.ok(n >= last && Number.isInteger(n)); last = n; }
  assert.equal(berriesOf(1.1), 8); assert.equal(berriesOf(1.7), 16); last = 0; for (let m = RULES.stone.least; m <= RULES.stone.most; m += 0.2) { const n = rocksOf(m); assert.ok(n >= Math.max(2, last) && n <= 10 && Number.isInteger(n)); last = n; } assert.equal(last, 10); assert.ok(stonesOf(6) >= 1 && stonesOf(12) <= 5); assert.equal(stonesOf(0), 1); for (const k of ['tree', 'stone']) assert.ok(swingsBy(k, 0) >= 2 && swingsBy(k, 99) <= 6);
});
test('a stone axe cuts only thin trees; a better one cuts any; and a boulder or a bush is never too thick', () => {
  const most = RULES.cuts.axe; assert.ok(most > 0.15 && most < 1, 'thin ones yes, the great ones no'); assert.equal(tooThick(tree(0, 1, most), 'axe'), false); assert.equal(tooThick(tree(0, 1, most + 0.01), 'axe'), true); assert.equal(tooThick(tree(0, 1, 1.2), 'ironaxe'), false);
  assert.equal(tooThick({ kind: 'stone', r: 3 }, 'axe'), false); assert.equal(tooThick({ kind: 'berries', r: 3 }, 'axe'), false); assert.equal(tooThick(tree(0, 1, 1.2), null), false, 'no axe is what is said then');
});
test('the answer changes nothing of what a tree gives: right at once, after a mistake, or with the math off', () => {
  const p = fix({ id: 'x', name: 'x' }), q = deal(p, 'tree', { rand: seed(5) }), wrong = q.answers.findIndex((v) => v !== q.right), right = q.answers.indexOf(q.right); const a = woodOf(0.42); assert.equal(answer(p, q, wrong, { ms: 900, now: 1 }).right, false); assert.equal(answer(p, q, right, { ms: 900, helped: true, now: 2 }).right, true); assert.equal(woodOf(0.42), a);
});
test('a full pack takes what fits and leaves the rest', () => { const s = store(RULES.carry.pounds, RULES.carry.slots, [['axe', 1], ['stone', 23]]); const k = fits(s, 'wood', 8); assert.ok(k >= 0 && k < 8); add(s, 'wood', k); assert.equal(count(s, 'wood'), k); assert.equal(fits(s, 'wood', 1), 0); });

test('a tree is never sent down on you, your partner, or the lab, and away from you when nothing is in the way', () => {
  const t = { x: 0, z: 0, height: 18, r: 0.4 }, crown = { r: 3, from: 11 }, you = [0, -1.4]; const w = fallWay({ tree: t, crown, you, look: 0 }); assert.ok(w.safe); assert.ok(w.way[1] > 0.5, 'away from you'); assert.ok(Math.abs(w.off) > 0.4, 'and a little aside of the view');
  const R = seed(77); for (let i = 0; i < 400; i++) { const a = R() * 6.283, d = 1.6 + R() * 12, p = { x: Math.sin(a) * d, z: Math.cos(a) * d }, v = R() * 6.283, y = [Math.sin(v) * 1.4, Math.cos(v) * 1.4], f = fallWay({ tree: t, crown, you: y, look: R() * 6, people: [p] }); if (!f.safe) { assert.fail('no way down past ' + JSON.stringify(p)); } assert.ok(inLane({ tree: t, crown, way: f.way, ...p, r: 0.5 }) <= 0); assert.ok(inLane({ tree: t, crown, way: f.way, x: y[0], z: y[1], r: 0.5 }) <= 0); }
  const lab = { x: 0, z: 24, r: 13 }, g = fallWay({ tree: t, crown, you, look: 0, lab }); assert.ok(inLane({ tree: t, crown, way: g.way, ...lab }) <= 0, 'the lab stood straight ahead');
});
test('your partner stands clear of its way, of you and of your view of it', () => {
  const t = { x: 0, z: 0, height: 18, r: 0.4 }, crown = { r: 3, from: 11 }, you = [0.6, -1.3], eye = [0, -5]; for (const now of [{ x: 0, z: -2.6 }, { x: 0.4, z: 3 }, { x: -1, z: -3 }, { x: 5, z: 5 }]) { const way = fallWay({ tree: t, crown, you, look: 0 }).way, p = watchFrom({ now, tree: t, crown, way, you, eye }); assert.ok(p); assert.ok(inLane({ tree: t, crown, way, x: p[0], z: p[1], r: 0.8 }) <= 0); assert.ok(Math.hypot(p[0] - you[0], p[1] - you[1]) > 1.2); assert.ok(!(p[1] < -1 && Math.abs(p[0]) < 0.5), 'in the view'); }
  // (beside the eye she would fill a corner of the picture)
  for (const now of [{ x: 1.6, z: -3.6 }, { x: -1.7, z: -3.4 }, { x: 1.9, z: -3.4 }]) { const p = watchFrom({ now, tree: t, crown, way: [0, 1], you, eye }), dx = p[0] - eye[0], dz = p[1] - eye[1]; assert.ok(Math.hypot(dx, dz) > 2.4 || Math.abs(Math.atan2(dx, dz)) > 0.95, 'by the eye at ' + p); }
});
test('your partner walks round a tree the way that does not cross your view, however long; the shorter if neither does, or if they are in it already', () => {
  const t = { x: 0, z: 0 }, eye = [0, 5], at = (b, d = 3) => [Math.sin(b) * d, Math.cos(b) * d];          // (the eye at bearing 0; bearings grow toward +x)
  assert.equal(roundTo(t, at(-1), at(1.2), eye), -1, 'by the back'); assert.equal(roundTo(t, at(1), at(-1.2), eye), 1, 'by the back'); assert.equal(roundTo(t, at(1), at(2.5), eye), 1, 'the shorter'); assert.equal(roundTo(t, at(-1), at(-2.5), eye), -1, 'the shorter');
  assert.equal(roundTo(t, at(-0.2), at(1.2), eye), 1, 'out of it the shorter way'); assert.equal(roundTo(t, at(-1), at(1.2), null), 1, 'your own eyes: the shorter'); assert.equal(roundTo(t, at(-1, 7), at(1.2), eye), 1, 'behind the eye: the shorter');
});
test('the island comes back as it was left: stumps, picked bushes, split boulders; and what was not yet taken lies there', () => {
  const S = makeStore({ land: 'L' }); S.fell(3457); S.pick(12); S.split(99); S.tick(0.25); const lying = [{ id: 'wood', n: 5, x: 1, z: 2, turn: 0 }];
  const kept = JSON.parse(JSON.stringify(tidy({ inv: [['axe', 1], ['wood', 3]], hand: 'axe', at: { x: 1, y: 2, z: 3, heading: 0 }, math: false, lying, world: S.saved() }, RULES))); assert.equal(kept.math, false); assert.deepEqual(kept.lying, lying);
  const B = makeStore({ land: 'L', saved: kept.world }); assert.equal(B.refused, ''); near2(B.age(3457), 0.25, 1e-3); assert.ok(!B.laden(12)); assert.ok(B.isSplit(99)); assert.equal(B.age(3458), -1);
});
test('a rolling piece of stone stops at your boots, and only then', () => {
  const world = [[0.3, 0, 0], [-0.3, 0, 0], [0, 0, 0.3], [0, 0, -0.3]], piece = (x, v) => ({ at: [x, 0, 0], v: [v, 0, 0], world });
  const far = piece(0, 1); assert.equal(offBoots(far, [2, 0]), false); assert.deepEqual([far.at[0], far.v[0]], [0, 1]);
  const on = piece(1.8, 1.5); assert.equal(offBoots(on, [2, 0]), true); assert.ok(on.at[0] + 0.3 <= 2 - 0.36 + 1e-9); assert.ok(Math.abs(on.v[0]) < 1e-9);
  const going = piece(1.8, -1.5); offBoots(going, [2, 0]); assert.equal(going.v[0], -1.5);
});
test('an arm cut from a coat is closed where it was cut, and only there', () => {
  const src = readFileSync(new URL('../src/arms.js', import.meta.url), 'utf8'), a = src.indexOf('export function capsOf'), b = src.indexOf('export function makeArms'), capsOf = new Function(src.slice(a, b).replace('export ', '') + '; return capsOf;')();
  // a tube of four rings of eight corners, open at both ends; the arm is the first two bands
  const all = [], N = 8; for (let r = 0; r < 3; r++) for (let i = 0; i < N; i++) { const p = r * N + i, q = r * N + (i + 1) % N; all.push(p, q, p + N, q, q + N, p + N); } const own = all.slice(0, 2 * N * 6), caps = capsOf(all, own, (i) => i);
  assert.equal(caps.length, (N - 2) * 3); assert.ok(caps.every((i) => i >= 16 && i < 24)); assert.equal(capsOf(all, all, (i) => i).length, 0);
});
test('a canoe you have just stepped out of has its sign whichever way you look, and before the fish; a few steps off it is the fish again', () => {
  const canoe = { kind: 'station', id: 'b1', x: 0, z: 0, r: 0.5, half: 1.95, heading: 0, reach: 1.6, beside: 0.8, last: 0 }, fish = (x, z, last) => ({ kind: 'fish', id: 'fish', x, z, r: 0.35, reach: 3.6, last }), at = (x, yaw, f) => inFront({ me: { x, z: 0 }, yaw, things: [canoe, f] })?.kind;
  for (let yaw = -3; yaw <= 3; yaw += 0.5) { assert.equal(at(0.8, yaw, fish(1.6, 0.4, 3)), 'station', 'looking ' + yaw); assert.equal(at(-1.2, yaw, fish(-2, 0, 3)), 'station'); }
  assert.equal(at(0.8, Math.PI / 2, fish(1.6, 0, 0)), 'fish', 'the spear in your hand'); assert.equal(at(3.4, Math.PI / 2, fish(4.2, 0, 0.9)), 'fish'); assert.equal(at(1.9, Math.PI / 2, fish(2.7, 0, 3)), 'fish', 'turned away from it, two steps off');
});
test('a sleeping hunter has its sign from behind it: its own body does not hide its mouth; another animal, or a trunk, does', () => {
  const mouth = { kind: 'lay', id: 'hunter7', beast: 7, x: 0, z: 4, r: 0.35, reach: 5 }, body = { x: 0, z: 2, r: 0.6, heading: 0, half: 1, beast: 7 }; assert.equal(inFront({ me, yaw: 0, things: [mouth], shapes: [body] }), mouth); assert.equal(inFront({ me, yaw: 0, things: [mouth], shapes: [{ ...body, beast: 8 }] }), null); assert.equal(inFront({ me, yaw: 0, things: [mouth], shapes: [{ x: 0, z: 2, r: 0.3 }] }), null);
});
test('a loose thing right at your feet keeps its sign behind your heels too; one a step behind you, or a tree there, has none', () => {
  const stick = (z, id = 's1', more = {}) => ({ kind: 'loose', what: 'stick', use: true, id, x: 0.05, z, r: 0.1, ...more }); for (const yaw of [0, 1.5, 3.1, -2]) assert.ok(inFront({ me, yaw, things: [stick(-0.3)] }), 'looking ' + yaw); assert.equal(inFront({ me, yaw: 0, things: [stick(-0.9)] }), null); assert.equal(inFront({ me, yaw: 0, things: [stick(-0.3, 'rope1', { what: undefined, beast: 1 })] }), null); assert.equal(inFront({ me, yaw: 0, things: [tree(0, -0.6)] }), null);
  // (walking over a floor full of them: each has the sign once, one after the other, and none comes back to it)
  for (const gap of [0.25, 0.5, 0.8, 1.6]) { const all = Array.from({ length: 14 }, (_, i) => ({ kind: 'loose', what: 'stick', use: true, id: 's' + i, x: 0.25 * Math.sin(i * 2.3), z: 1 + i * gap, r: 0.1 })), had = []; let was = null; for (let z = 0; z < 3 + 14 * gap; z += 0.025) { was = inFront({ me: { x: 0, z }, yaw: 0.04 * Math.sin(z * 9), things: all, was }); if (was && had[had.length - 1] !== was.id) had.push(was.id); } assert.equal(new Set(had).size, had.length, gap + ' m: ' + had); assert.ok(had.length > 5); }
});
// (2026-12-27: with meat in the pack a sleeping hunter five metres off had the sign before a hurt partner at your feet, and a stone behind your heels had it before the animal you held berries out to)
test('one that sleeps comes before what lies loose, and only before that; what lies behind your heels, when nothing before you has a sign', () => {
  const mouth = (z) => ({ kind: 'lay', id: 'hunter7', beast: 7, x: 0.3, z, r: 0.35, reach: 5, last: 0.2, first: true }), mate = { kind: 'mate', id: 'mate', x: 0, z: 1.2, r: 0.3, reach: 1.8, last: 0 }, stone = (x, z) => ({ kind: 'loose', what: 'stone', id: 's1', x, z, r: 0.1, last: -0.15 }), heap = { kind: 'heap', id: 'h1', x: 0.1, z: 0.6, r: 0.2, last: 0 };
  for (const z of [2, 3, 4, 4.9]) { assert.equal(inFront({ me, yaw: 0, things: [mate, mouth(z)] })?.kind, 'mate', 'somebody hurt, ' + z); assert.equal(inFront({ me, yaw: 0, things: [mate, mouth(z)], was: { kind: 'lay', id: 'hunter7' } })?.kind, 'mate'); assert.equal(inFront({ me, yaw: 0, things: [stone(0.05, 0.3), heap, mouth(z)] })?.kind, 'lay', 'a stone at your feet, ' + z); }
  const feed = (z) => ({ kind: 'feed', id: 'a7', beast: 7, x: 0, z, r: 0.5, reach: 4, last: 1.6 }); for (const z of [1.2, 2, 4]) { assert.equal(inFront({ me, yaw: 0, things: [stone(0.05, -0.3), feed(z)] })?.kind, 'feed', 'behind your heels, ' + z); assert.equal(inFront({ me, yaw: 0, things: [stone(0.05, -0.3), feed(z)], was: { kind: 'loose', id: 's1' } })?.kind, 'feed'); } assert.equal(inFront({ me, yaw: 0, things: [stone(0.05, -0.3)] })?.kind, 'loose'); assert.equal(inFront({ me, yaw: 0, things: [stone(0.05, 0.5), feed(2)] })?.kind, 'loose', 'before you, as ever');
});
