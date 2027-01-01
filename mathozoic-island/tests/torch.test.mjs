// The torch in the left hand (src/torchsum.js, torch.js): what it does as you take it out, work, walk off and put it away; in rain; and where it is in your own eyes' picture.
import test from 'node:test'; import assert from 'node:assert/strict';
import { startOf, turn, inRain, flicker, atEdge, EDGE } from '../src/torchsum.js?v=2';
import { DEFENCE } from '../src/rules_defence.js?v=4';
import { RECIPES, GOODS } from '../src/rules_things.js?v=11';
import { RULES } from '../src/rules.js?v=13';
const F = DEFENCE.torch, dt = 1 / 60, free = { want: true, may: true, busy: false, plant: true, quick: false, off: 0.5 };
const go = (s, now, secs, each = () => {}) => { const said = []; for (let i = 0; i < Math.round(secs / dt); i++) { const w = turn(s, { ...free, ...now }, dt); if (w) said.push(w); each(s, i * dt); } return said; };
const held = () => { const s = startOf(); go(s, {}, 2); return s; };

test('by hand, one stick and two vines, and it goes into the left hand', () => { const r = RECIPES.find((q) => q.id === 'torch'); assert.equal(r.at, 'hand'); assert.deepEqual(r.of, { stick: 1, vine: 2 }); assert.ok(RULES.make.things.includes('torch')); assert.equal(GOODS.torch.left, true); assert.ok(!GOODS.torch.one, 'two of them: one for your partner'); });
test('asked for it grows out of the fist and catches; put away its fire is out before it has gone', () => {
  const s = startOf(); assert.deepEqual(go(s, {}, 2), ['lit']); assert.deepEqual([s.how, s.g, s.life, s.share, s.u], ['hand', 1, 1, 1, 0]);
  let last = 1; assert.deepEqual(go(s, { want: false }, 1, (q) => { if (q.g > 0) last = q.life; }), ['out']); assert.equal(s.g, 0); assert.equal(last, 0); assert.equal(s.share, 0);
});
test('both hands at work: into the ground beside you, burning all the while, the hand let go; free again it is taken up', () => {
  const s = held(), low = []; assert.deepEqual(go(s, { busy: true }, 3, (q) => low.push(q.life)), ['set']); assert.deepEqual([s.how, s.u, s.share, s.g], ['stands', 1, 0, 1]); assert.equal(Math.min(...low), 1, 'it never goes out');
  assert.deepEqual(go(s, {}, 1), ['up']); assert.deepEqual([s.how, s.u, s.share, s.life], ['hand', 0, 1, 1]);
});
test('the hand never lets go of it on the way down, and has hold of it before it comes up', () => {
  const s = held(); go(s, { busy: true }, 1, (q) => { if (q.u < 1) assert.equal(q.share, 1); }); go(s, {}, 1, (q) => { if (q.u < 1) assert.equal(q.share, 1); });
});
test('a bow drawn in a hurry: the hand is free at once', () => { const s = held(); go(s, { busy: true, quick: true }, 0.13); assert.equal(s.share, 0); go(s, { busy: true, quick: true }, 0.2); assert.equal(s.u, 1); });
test('no room beside you, or none to put it in: it is out, and lights again by itself', () => { const s = held(); assert.deepEqual(go(s, { busy: true, plant: false }, 2), ['out']); assert.equal(s.g, 0); assert.deepEqual(go(s, {}, 1), ['lit']); });
test('walked off from it: it goes out there and comes to your hand', () => {
  const s = held(); go(s, { busy: true }, 1); assert.deepEqual(go(s, { busy: true, off: F.leaves + 0.1 }, 1), ['out']); assert.equal(s.g, 0); assert.deepEqual(go(s, { off: 9 }, 1), ['lit']); assert.equal(s.how, 'hand');
  const t = held(); go(t, { busy: true }, 1); assert.deepEqual(go(t, { off: F.near + 0.2 }, 2), ['out', 'lit'], 'free, but further than the hand goes');
});
test('indoors, on an animal, knocked down: away, and back by itself', () => { const s = held(); assert.deepEqual(go(s, { may: false }, 1), ['out']); assert.equal(s.g, 0); assert.deepEqual(go(s, {}, 1), ['lit']); });
test('rain makes it smaller and never puts it out, and it is never quite still', () => { let was = 2; for (const w of [0, 0.3, 0.7, 1, 1.6]) { const r = inRain(w); assert.ok(r.flame <= was); was = r.flame; assert.ok(r.flame >= 0.4 && r.light >= 0.5); } const v = Array.from({ length: 300 }, (_, i) => flicker(i / 30)); assert.ok(Math.min(...v) > 0.8 && Math.max(...v) < 1.2 && Math.max(...v) - Math.min(...v) > 0.15); });
test('less of a wall to hunters than a campfire: nearer, and only some of the time', () => { assert.ok(F.keeps.r < DEFENCE.fire.keeps); assert.ok(F.keeps.force > 0 && F.keeps.force < 1); assert.ok(F.light.reach < DEFENCE.fire.light.reach && F.light.power < DEFENCE.fire.light.power); });
test('in your own eyes: the flame by the left edge, wide or upright, never near the middle, its stick out of the picture under it', () => {
  for (const [fov, aspect] of [[66, 16 / 9], [66, 4 / 3], [80, 400 / 860], [66, 21 / 9]]) { const tan = Math.tan(fov * Math.PI / 360), A = atEdge(tan, aspect), x = A.flame[0] / (tan * aspect * A.flame[2]), y = A.flame[1] / (tan * A.flame[2]), hx = A.hand[0] / (tan * aspect * A.hand[2]), hy = A.hand[1] / (tan * A.hand[2]); assert.ok(x <= -EDGE && x > -0.95, 'flame ' + x); assert.ok(Math.abs(y) < 0.4); assert.ok(hx < -1 || hy < -1); const long = Math.hypot(...A.flame.map((v, i) => v - A.hand[i])); assert.ok(long > 0.4 && long < 0.97, 'the stick is long enough: ' + long); }
});
