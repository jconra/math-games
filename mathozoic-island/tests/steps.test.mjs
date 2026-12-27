// Feet (src/steps.js): nobody turns like a statue, and no walk is hurried past its stride.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeTurn, gait, STEP } from '../src/steps.js';
const FEET = [[0.1, 0.02], [-0.1, -0.02]], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function turn(by, from = 0.4) { const T = makeTurn(); T.start(from, FEET); const seen = []; let t = 0; for (; t < 6; t += 1 / 60) { const r = T.step(1 / 60, from + by); seen.push(r); if (!r.busy) break; } return { seen, t, end: seen.at(-1) }; }
test('turned round with steps: a foot is moved only while it is off the floor, and one of them always stands', () => {
  for (const by of [0.7, -1.2, 1.57, -2.4, 3.1]) {
    const { seen, t, end } = turn(by); assert.ok(Math.abs(wrap(end.heading - 0.4 - by)) < 0.05, by + ' ends ' + end.heading); assert.ok(t < 3, `${by}: ${t} s`); let lifts = seen[0].feet.some((f) => f.up > 0) ? 1 : 0;
    for (let k = 1; k < seen.length; k++) { const a = seen[k - 1].feet, b = seen[k].feet; assert.ok(b[0].up === 0 || b[1].up === 0, 'both off the floor'); for (const i of [0, 1]) { const m = Math.hypot(a[i].x - b[i].x, a[i].z - b[i].z); if (b[i].up === 0 && a[i].up === 0) assert.ok(m < 1e-9, 'a standing foot slid ' + m); if (b[i].up > 0 && a[i].up === 0) lifts++; } const d = Math.abs(wrap(seen[k].heading - seen[k - 1].heading)); assert.ok(d < 0.075, 'the body jumped round ' + d); for (const i of [0, 1]) assert.ok(Math.abs(wrap(b[i].heading - seen[k].heading)) < 1.0, 'legs crossed'); }
    assert.ok(lifts >= 2 * Math.ceil((Math.abs(by) - STEP.small) / STEP.most) - 1 && lifts >= 2, `${by}: ${lifts} steps`); for (const i of [0, 1]) assert.ok(Math.abs(wrap(end.feet[i].heading - 0.4 - by)) < 0.07);
  }
});
test('stopped in the middle of a stride on a slope (home): the foot in the air comes down first, each is home after one step, turn or no turn; and without it all is as it was', () => {
  const home = [[0.1, 0.01], [-0.1, 0.02]], mid = [[0.1, 0.32], [-0.1, -0.3]]; for (const by of [0, 0.15, 0.9, -2]) for (const air of [[0, 0.12], [0.12, 0], [0, 0]]) {
    const T = makeTurn(); T.start(0, mid, home, air); let first = -1, t = 0, r; for (; t < 5; t += 1 / 60) { r = T.step(1 / 60, by); assert.ok(r.feet[0].up === 0 || r.feet[1].up === 0); if (first < 0) first = r.feet.findIndex((f) => f.up > 0); if (!r.busy) break; } const said = `turned ${by}, in the air ${air}`; assert.ok(!r.busy && t < 2.6, said + ': ' + t); if (air[0] !== air[1]) assert.equal(first, air[0] > air[1] ? 0 : 1, said);
    T.own.forEach((o, i) => assert.ok(Math.hypot(o[0] - home[i][0], o[1] - home[i][1]) < 1e-6, said + ': foot ' + i + ' stands at ' + o)); assert.ok(Math.abs(wrap(r.heading - by)) < 0.05, said);
  }
  const T = makeTurn(); T.start(0, mid); for (let i = 0; i < 200; i++) T.step(1 / 60, 0.9); assert.deepEqual(T.own, mid); const S = makeTurn(); S.start(0, home, home, [0.01, 0]); const r = S.step(1 / 60, 0.1); assert.ok(r.feet.every((f) => f.up === 0), 'who stands well is not made to step');
});
test('a small turn is made over standing feet', () => { const { seen, end } = turn(0.2); assert.ok(seen.every((s) => s.feet.every((f) => f.up === 0))); assert.ok(Math.abs(end.heading - 0.6) < 0.04); });
test('the way they are to face may move while they turn', () => { const T = makeTurn(); T.start(0, FEET); let t = 0, r; for (; t < 5; t += 1 / 60) { r = T.step(1 / 60, Math.min(1.8, 0.8 + t)); if (!r.busy && t > 1.2) break; } assert.ok(Math.abs(r.heading - 1.8) < 0.3 && !r.busy); });
test('walk or run: no flicker about one speed', () => { let g = 'Walk', n = 0; for (let i = 0; i < 200; i++) { const h = gait(1.95 + 0.12 * Math.sin(i), g); if (h !== g) n++; g = h; } assert.ok(n <= 1); assert.equal(gait(1.6), 'Walk'); assert.equal(gait(2.2), 'Run'); assert.equal(gait(1.6, 'Run'), 'Walk'); });
