// A press on a sign that says "Hold" (src/holdsign.js), and the partner who leads you somewhere while you stop for something (src/jobrules.js led).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { makeHold, HOLD } from '../src/holdsign.js?v=1'; import { led } from '../src/jobrules.js?v=10'; import { ORDERS } from '../src/rules_orders.js?v=7';
const at = (x, y, o = {}) => ({ pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y, ...o }), kit = () => { const seen = [], H = makeHold({ use: () => seen.push('use'), drags: () => seen.push('drags') }); return { H, seen, run: (secs) => { for (let t = 0; t < secs - 1e-9; t += 1 / 60) H.step(1 / 60); } }; };
test('held still, the work begins a moment later and goes on as long as it is held, a hand that moves a little and late notwithstanding', () => {
  const { H, seen, run } = kit(); H.down(at(300, 200)); assert.ok(H.on); assert.deepEqual(seen, []); H.move(at(304, 203)); run(0.2); assert.deepEqual(seen, ['use']); run(1); H.move(at(330, 200)); assert.ok(H.on, 'it has been at it for a second'); run(1); assert.deepEqual(seen, ['use'], 'begun once'); H.up(at(330, 200)); assert.ok(!H.on);
});
test('a press that goes off to a side turns the view, at once or after the work has begun', () => {
  for (const wait of [0, 0.3]) { const { H, seen, run } = kit(); H.down(at(300, 200)); run(wait); H.move(at(300 + HOLD.mouse + 2, 200)); assert.ok(!H.on); assert.deepEqual(seen, wait ? ['use', 'drags'] : ['drags']); run(1); H.up(at(400, 200)); assert.deepEqual(seen, wait ? ['use', 'drags'] : ['drags'], 'and is nothing more'); }
  const { H, seen } = kit(), finger = { pointerType: 'touch' }; H.down(at(300, 200, finger)); H.move(at(315, 200, finger)); assert.ok(H.on, 'a finger is not so still'); H.move(at(325, 200, finger)); assert.ok(!H.on); assert.deepEqual(seen, ['drags']);
});
test('a short tap is what it was; taken away it is nothing; another finger does not count; on the ring of a work under way nothing is begun anew', () => {
  const a = kit(); a.H.down(at(1, 1)); a.run(0.05); a.H.up(at(1, 1)); assert.deepEqual(a.seen, ['use']); assert.ok(!a.H.on); const b = kit(); b.H.down(at(1, 1)); b.H.up(at(1, 1), true); assert.deepEqual(b.seen, []);
  const c = kit(); c.H.down(at(1, 1)); c.H.move(at(99, 1, { pointerId: 2 })); c.H.up(at(99, 1, { pointerId: 2 })); assert.ok(c.H.on); const d = kit(); d.H.down(at(1, 1), true); d.run(1); d.H.up(at(1, 1)); assert.deepEqual(d.seen, []);
});
test('gather.js gives a look round to shared/input.js, which knows it', () => { const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8'); assert.match(read('../src/gather.js'), /drags: \(e\) => input\.drags\?\.\(e\)/); assert.match(read('../../shared/input.js'), /I\.drags = \(e\) =>/); });

// (your partner, 5 m ahead of you, on the way to iron 100 m off)
const R = ORDERS.hints, start = () => ({ close: 2.6, near: 100, idle: -3, t: -1.5, most: 280 }), go = (A, o, secs) => { let how = null; for (let t = 0; t < secs - 1e-9; t += 1 / 30) { how = led(A, { yours: 100, left: 96, apart: 4, ...o }, 1 / 30, R); if (how === 'over' || how === 'there') break; } return how; };
test('leading you: they go while you come, wait when they are too far ahead, and are done when you are there', () => {
  const A = start(); assert.equal(go(A, { both: true }, 60), 'goes'); assert.equal(led(A, { yours: 90, left: 84, apart: 6 }, 1 / 30, R), 'waits'); assert.equal(led(A, { yours: 80, left: 78, apart: 9 }, 1 / 30, R), 'waits'); assert.equal(A.near, 80); assert.equal(led(A, { yours: 4, left: 2.5, apart: 2 }, 1 / 30, R), 'there'); assert.equal(led(A, { yours: 2.5, left: 6, apart: 4 }, 1 / 30, R), 'there');
});
test('you stop for a vine on the way: they wait for you and lead on; at something longer they come to you, and lead on when it is done; and only who does not come is given up', () => {
  const A = start(); go(A, { both: true }, 10); assert.equal(go(A, { hands: true }, 1.5), 'waits'); assert.equal(go(A, {}, 0.5), 'goes'); go(A, { both: true }, 1); assert.equal(go(A, { hands: true }, 25), 'hands', 'a tree, or a question with its Help'); assert.equal(go(A, { both: true }, 1), 'goes'); assert.equal(go(A, { hands: true }, 120), 'over', 'two minutes at something else');
  const B = start(); go(B, { both: true }, 5); let t = 0; while (led(B, { yours: 100, left: 97, apart: 3 }, 1 / 30, R) !== 'over') { t += 1 / 30; assert.ok(t < 20); } assert.ok(Math.abs(t - R.leads) < 0.5, 'standing about for ' + t);
});
