// The Hologram UI Lab's plain sums: node --test labs/holo-ui/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEMS, ORDER, TEN, store, count, weight, room, add, take, move, segments, bestTool, chopsFor, swingsFor, woodFrom, question, help, pace, hungerWord, snap, fence, postsAlong, BAY, long } from '../logic.js';
import { outline } from '../frame.js';
import { has } from '../type.js';
import { DIALS, ORDER as FIRST, TIERS, setTier, on } from '../dials.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' is not ' + b);

test('like things stack: one slot a kind, its count growing', () => {
  const s = store(100, 12); add(s, 'wood', 3); add(s, 'stone', 1); add(s, 'wood', 4);
  assert.deepEqual(s.slots.filter(Boolean), [{ id: 'wood', n: 7 }, { id: 'stone', n: 1 }]);
});
test('one weight: every thing in the store by its pounds', () => {
  near(weight(store(100, 12, [['wood', 3], ['stone', 4], ['fibre', 12], ['berries', 8]])), 15 + 16 + 3 + 0.8);
});
test('nothing goes in past the limit, and what does not fit is left where it was', () => {
  const you = store(20, 12, [['wood', 3]]), crate = store(400, 12, [['ore', 6], ['fibre', 40]]);
  assert.equal(room(you, 'ore'), 0); assert.deepEqual(move(crate, you, 0), { id: 'ore', n: 0, left: 6 });
  assert.deepEqual(move(crate, you, 1), { id: 'fibre', n: 20, left: 20 }); near(weight(you), 20); assert.equal(count(crate, 'fibre'), 20);
});
test('a full set of slots takes more of what it has, and nothing new', () => {
  const s = store(100, 2, [['wood', 1], ['rope', 1]]); assert.equal(add(s, 'stone', 1), 0); assert.equal(add(s, 'rope', 2), 2);
});
test('moving a stack neither makes nor loses anything', () => {
  const a = store(100, 12, [['stone', 9]]), b = store(400, 12, [['stone', 5]]); move(a, b, 0); assert.equal(count(a, 'stone') + count(b, 'stone'), 14); assert.equal(count(b, 'stone'), 14); assert.equal(a.slots[0], null);
});
test('taking some of a stack leaves the rest; taking all empties its slot', () => {
  const s = store(100, 3, [['berries', 5]]); assert.deepEqual(take(s, 0, 2), { id: 'berries', n: 2 }); assert.equal(count(s, 'berries'), 3); take(s, 0); assert.equal(s.slots[0], null);
});
test('the storage bar: one piece a kind, end to end, each as long as its weight', () => {
  const s = store(100, 12, [['rope', 5], ['wood', 4], ['stone', 5]]), q = segments(s);
  assert.deepEqual(q.map((p) => p.id), ['wood', 'stone', 'rope']); near(q[0].from, 0); for (let i = 1; i < q.length; i++) near(q[i].from, q[i - 1].to);
  near(q[0].to - q[0].from, 0.2); near(q[q.length - 1].to, weight(s) / 100);
});
test('the best axe is taken, whichever slot it is in', () => {
  assert.equal(bestTool(store(100, 5, [['axe', 1], ['ironaxe', 1]]), 'axe'), 'ironaxe'); assert.equal(bestTool(store(100, 5, [['ironaxe', 1], ['axe', 1]]), 'axe'), 'ironaxe'); assert.equal(bestTool(store(100, 5, [['spear', 1]]), 'axe'), null);
});
test('his question: 3 chops an inch of diameter, radius 2, is 12', () => {
  for (const [r, n] of [[2, 12], [3, 18]]) for (let seed = 0; seed < 40; seed++) { const q = question(r, seed); assert.equal(chopsFor(r), n); assert.equal(q.right, n); assert.equal(q.answers.length, 4); assert.equal(new Set(q.answers).size, 4); assert.ok(q.answers.includes(n)); }
  assert.ok(new Set(Array.from({ length: 40 }, (_, s) => question(2, s).answers.indexOf(12))).size > 2, 'the right answer is not always in the same place');
});
test('Help never gives the answer away, and gets as far as the last sum', () => {
  const h = help(2); assert.ok(h.every((l) => !/\b12\b/.test(l))); assert.match(h[2], /3 × 4 = \?/);
});
test('the question reads word for word as its maker wrote it, and is never made easier by the swing', () => {
  for (const r of [2, 3]) { assert.deepEqual(question(r).lines, ['It takes 3 chops for every inch of diameter. The tree\'s radius is ' + r + ' inches.', 'How many chops does it take?']); assert.equal(question(r).right, 3 * 2 * r); assert.equal(swingsFor(r), chopsFor(r) / 3); assert.equal(swingsFor(r), Math.round(swingsFor(r))); }
});
test('the same wood with math on and off: the yield asks only for the tree', () => {
  assert.equal(woodFrom({ radius: 2 }), 4); assert.equal(woodFrom.length, 1);
  const src = readFileSync(new URL('../chop.js', import.meta.url), 'utf8'), a = src.indexOf('function collect('), b = src.indexOf('\n  }\n', a), body = src.slice(a, b);
  assert.ok(a > 0 && body.includes('woodFrom(t)')); assert.ok(!/\bmath\b/.test(body), 'collect() reads the math switch'); assert.equal(src.split('collect(t)').length - 1, 2, 'one way to the wood, for both');
  const f = src.slice(src.indexOf('function fell('), a); assert.ok(!/\bmath\b/.test(f), 'fell() reads the math switch');
});
test('hunger: full pace until very hungry, then slower the emptier', () => {
  assert.equal(pace(100), 1); assert.equal(pace(30), 1); assert.ok(pace(20) < 1 && pace(10) < pace(20)); near(pace(0), 0.5); assert.deepEqual([64, 39, 24].map(hungerWord), ['', 'Hungry', 'Very hungry']);
});
test('snapping: to the nearest metre, both ways, and never minus nothing', () => {
  assert.deepEqual(snap([1.4, -2.6]), [1, -3]); assert.deepEqual(snap([-0.2, 0.4]), [0, 0]); assert.ok(Object.is(snap([-0.2, 0])[0], 0));
});
test('a fence: a post every 2 m at most, three rails between posts, corners shared', () => {
  const f = fence([[0, 0], [6, 0], [6, 4]]); near(f.length, 10); assert.equal(f.posts, 6); assert.equal(f.rails, 15); assert.equal(f.logs, 8); assert.equal(f.rope, 6);
  assert.equal(fence([[0, 0], [6, 0], [6, 0]]).posts, 4, 'the pointer resting on the last post is not a post');
  const c = fence([[0, 0], [4, 0], [4, 4], [0, 4]], true); near(c.length, 16); assert.equal(c.posts, 8); assert.equal(c.rails, 24);
  const p = postsAlong([[0, 0], [5, 0]]); assert.equal(p.length, 4); for (let i = 1; i < p.length; i++) assert.ok(long([p[i - 1], p[i]]) <= BAY);
});
test('every frame is drawn in level, upright and 45 degree lines only', () => {
  for (const spec of [{ cut: 14 }, { cut: [16, 10, 0, 22], steps: { top: [[18, 128, 7]], right: [[60, 120, 5]], bottom: [[-120, -26, -6]], left: [[70, 150, 5]] } }]) {
    const p = outline(0, 0, 320, 240, spec); p.forEach((a, i) => { const b = p[(i + 1) % p.length], dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); assert.ok(dx < 1e-6 || dy < 1e-6 || Math.abs(dx - dy) < 1e-6, a + ' to ' + b); });
  }
});
test('every letter the screens use has been drawn', () => {
  const words = [...Object.values(ITEMS).flatMap((i) => [i.name, i.does, i.word || '']), ...help(2), ...question(2).lines, '0123456789 +-.,:?!/\'×=()'].join(''); for (const c of new Set(words)) if (c !== ' ') assert.ok(has(c), 'no "' + c + '"');
});
test('every thing has a weight, a name and a place along the bar', () => {
  for (const id in ITEMS) { assert.ok(ITEMS[id].lb > 0 && ITEMS[id].name && ITEMS[id].does); assert.ok(ORDER.includes(id)); } assert.equal(TEN.length, 10);
});
test('the dials: { name, steps, set }, the lowest step for potato, and whoever listens is told', () => {
  for (const [k, d] of Object.entries(DIALS)) { assert.equal(d.name, k); assert.ok(d.steps.length > 1); assert.equal(d.tiers.length, TIERS.length); assert.equal(d.tiers[0], 0); assert.ok(d.about && d.label); assert.ok(FIRST.includes(k)); }
  let got = null; on('beam', (v) => { got = v; }); setTier('potato'); assert.equal(got, 40); setTier('gaming'); assert.equal(got, 1200); DIALS.beam.set(99); assert.equal(DIALS.beam.step, 3);
});
