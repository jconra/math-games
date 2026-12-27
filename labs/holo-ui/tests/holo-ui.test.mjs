// The Hologram UI Lab's plain sums: node --test labs/holo-ui/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEMS, ORDER, TEN, HANDY, store, count, weight, room, fits, toolsIn, add, take, move, segments, bestTool, chopsFor, swingsFor, hangBeside, ringBeside, laid, woodFrom, pace, paceOf, hungerWord, thirstWord, snap, fence, postsAlong, BAY, long } from '../logic.js';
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
test('what is in the air is counted before more is promised, and asking changes nothing', () => {
  const s = store(100, 12, [['wood', 17]]), was = JSON.stringify(s); assert.equal(fits(s, 'wood', 9), 3); assert.equal(fits(s, 'wood', 9, [{ id: 'wood', n: 2 }]), 1); assert.equal(fits(s, 'berries', 500, [{ id: 'wood', n: 2 }, { id: 'stone', n: 1 }]), 10); assert.equal(fits(s, 'wood', 0), 0); assert.equal(JSON.stringify(s), was);
});
test('the number keys: every tool there is has a place in their one order', () => {
  assert.deepEqual([...HANDY].sort(), ORDER.filter((id) => ITEMS[id].tool).sort()); assert.deepEqual(toolsIn(store(100, 12, [['ironaxe', 1], ['wood', 2], ['spear', 1]])), ['spear', 'ironaxe', null, null, null]);
});
test('what a game asks for brings nothing of this page with it: no clearing, no people, no windows', () => {
  const seen = new Set(), go = (f) => { if (seen.has(f)) return; seen.add(f); for (const m of readFileSync(new URL('../' + f, import.meta.url), 'utf8').matchAll(/from '\.\/([\w-]+\.js)/g)) go(m[1]); }; for (const f of ['inventory.js', 'beam.js', 'hungry.js', 'figure.js', 'grip.js', 'prompt.js', 'over.js', 'map.js']) go(f);
  for (const f of ['stage.js', 'people.js', 'walk.js', 'chop.js', 'marks.js', 'main.js', 'windows.js']) assert.ok(!seen.has(f), f + ' comes with them');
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
test('a tree falls in a few heavy swings, whatever its question counts: 12 chops are 4 of 3, and never fewer than 2 or more than 6', () => {
  assert.equal(chopsFor(2), 12); assert.equal(swingsFor(12), 4); assert.equal(swingsFor(18), 6); assert.equal(swingsFor(3), 2); assert.equal(swingsFor(6), 2); let few = 0; for (let n = 1; n <= 400; n++) { assert.ok(swingsFor(n) >= few, 'more chops, never fewer blows: ' + n); few = swingsFor(n); }
  for (let n = 1; n <= 400; n++) { const k = swingsFor(n); assert.ok(Number.isInteger(k) && k >= 2 && k <= 6, n + ' chops in ' + k); }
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
test('thirst slows a walk the same way as hunger, the worse of the two decides, and each has its own words', () => {
  assert.equal(paceOf({ food: 100, drink: 100 }), 1); assert.equal(paceOf({ food: 100, drink: 30 }), 1); near(paceOf({ food: 100, drink: 0 }), 0.5); assert.equal(paceOf({ food: 10, drink: 20 }), pace(10)); assert.equal(paceOf({ food: 20, drink: 10 }), pace(10)); assert.equal(paceOf({ food: 12 }), pace(12));
  assert.deepEqual([64, 39, 24].map(thirstWord), ['', 'Thirsty', 'Very thirsty']);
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
  const words = [...Object.values(ITEMS).flatMap((i) => [i.name, i.does, i.word || '']), '0123456789 +-.,:?!/\'×=()'].join(''); for (const c of new Set(words)) if (c !== ' ') assert.ok(has(c), 'no "' + c + '"');
});
test('every thing has a weight, a name and a place along the bar', () => {
  for (const id in ITEMS) { assert.ok(ITEMS[id].lb > 0 && ITEMS[id].name && ITEMS[id].does); assert.ok(ORDER.includes(id)); } assert.equal(TEN.length, 10);
});
test('the dials: { name, steps, set }, the lowest step for potato, and whoever listens is told', () => {
  for (const [k, d] of Object.entries(DIALS)) { assert.equal(d.name, k); assert.ok(d.steps.length > 1); assert.equal(d.tiers.length, TIERS.length); assert.equal(d.tiers[0], 0); assert.ok(d.about && d.label); assert.ok(FIRST.includes(k)); }
  let got = null; on('beam', (v) => { got = v; }); setTier('potato'); assert.equal(got, 12); setTier('gaming'); assert.equal(got, 360); DIALS.beam.set(99); assert.equal(DIALS.beam.step, 3);
});
test('a card hangs beside the thing and whoever works at it, over neither: right, or left where only there is room; smaller where there is room at neither', () => {
  const Q = hangBeside(-0.5, 0.3, 1, 0.1, 2); assert.ok(Q.side === 1 && Q.fit === 1 && Math.abs(Q.at - 0.9) < 1e-9); const L = hangBeside(0, 1.4, 1, 0.1, 2); assert.equal(L.side, -1); assert.ok(Math.abs(L.at + 0.6) < 1e-9 && L.fit === 1);
  const S = hangBeside(-0.7, 0.7, 1, 0.1, 1.7); assert.equal(S.side, 1); assert.ok(Math.abs(S.fit - 0.9) < 1e-9 && Math.abs(S.at + S.fit / 2 - 1.7) < 1e-9, 'its far side just in the picture'); assert.equal(hangBeside(-1, 1, 1, 0.1, 1.2).fit, 0.8, 'never too small to read');
  assert.equal(hangBeside(0, 1.4, 1, 0.1, 2, 1).side, 1, 'settled as it opens, it keeps to its side');
});
test('a ring hangs beside the thing and never over whoever works at it; it keeps to its side; with no room on either side it is over the head', () => {
  const r = 0.2, who = (x) => ({ x, wide: 0.42, top: 0.9 }), clear = (o, w, y) => Math.abs(o.x - w.x) >= w.wide + r - 1e-9 || y + o.up - r >= w.top;
  assert.ok(Math.abs(ringBeside({ x: 0, y: 0, r }).x - r * 1.23) < 1e-9, 'nobody in the way: to the right of the thing');
  for (const x of [-0.9, -0.4, 0, 0.4, 0.9]) for (const most of [2, 1.2, 0.8]) for (const side of [0, 1, -1]) { const w = who(x), o = ringBeside({ x: 0, y: 0.2, r, who: w, most, side }); assert.ok(clear({ ...o, x: o.x + Math.sign(o.x - w.x) * r * 0.25 }, w, 0.2), `${x} ${most} ${side}: ${JSON.stringify(o)}`); assert.ok(Math.abs(o.x) <= most + 1e-9); }
  assert.equal(ringBeside({ x: 0, y: 0.2, r, who: who(0.4) }).side, -1, 'the nearer side'); assert.equal(ringBeside({ x: 0, y: 0.2, r, who: who(0.05), side: -1, most: 2 }).side, -1, 'kept');
  const up = ringBeside({ x: 0, y: 0.2, r, who: who(0), most: 0.3 }); assert.ok(up.up > 0.7 && up.x === 0); assert.equal(ringBeside({ x: 0, y: 1.3, r, who: who(0) }).up, 0, 'high enough as it is');
});
test('a line of light knows when it lies over a sign', () => {
  const sign = [100, 240, 90, 22]; assert.equal(laid([sign], [0, 262, 170, 17]), true); assert.equal(laid([sign], [0, 320, 170, 17]), false); assert.equal(laid([sign], [-200, 240, 100, 17]), false); assert.equal(laid([], [0, 0, 9, 9]), false); assert.equal(laid(undefined, [0, 0, 9, 9]), false);
});
