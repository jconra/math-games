// ECOSYSTEM RT29: an animal lying low is drawn down on its belly with its head up: down and up by the driver's own LieDown, no jump between frames.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeLieLow } from '../lielow.js?v=5';
import { makeCrowd, ST } from '../driver.js?v=10';
const CLIPS = { Idle: [4], LookAround: [5], Walk: [1, 1.2], Run: [0.7, 4], Eat: [3], Sniff: [4, 0.1], LieDown: [2], Sleep: [4], Curl: [4], Stalk: [2, 0.4] }, info = () => CLIPS, DT = 1 / 30;
// (how much of a pose each clip is, asleep and lying-down apart; LieDown also by how far down it is)
const parts = (p) => { const o = { up: 0, asleep: 0, down: 0 }; for (const q of p.b ? [p.a, p.b] : [p.a]) { if (q.clip === 'LieDown') { const k = q.t / 2; o.down += q.w * k; o.up += q.w * (1 - k); } else if (q.clip === 'Sleep' || q.clip === 'Curl') o.asleep += q.w; else o.up += q.w; } return o; };
// (plan: [seconds, state, low, speed] one after another; the poses frame by frame)
const play = (id, plan, on = true) => { const crowd = makeCrowd({ info }), low = makeLieLow({ info }), out = []; for (const [secs, state, isLow, v] of plan) for (let i = 0; i < secs / DT; i++) { const a = { id, kind: 'raptor', model: 'm', state: isLow ? ST.REST : state, v, x: 0, z: 0, s: 1 }; if (on) low.goes(id, isLow, v, crowd.drivers.get(id)); const p = crowd.step(DT, [a]).get(id); out.push({ low: isLow, ...(on ? low.step(id, isLow, 'm', p, DT) : p) }); } return out; };
test('lying low: it goes down, stays down awake (never asleep), breathes, and gets up; no pose jumps from one frame to the next', () => {
  for (const id of [3, 57, 208]) {
    const P = play(id, [[3, ST.IDLE, false, 0], [14, ST.IDLE, true, 0], [6, ST.IDLE, false, 0]]), lowF = P.filter((p) => p.low);
    assert.ok(parts(P[60]).up > 0.99, 'on its feet before'); assert.ok(Math.max(...P.map((p) => parts(p).asleep)) < 0.01, 'never its head down asleep');
    const late = lowF.slice(-240).map((p) => parts(p).down); assert.ok(Math.min(...late) > 0.9, 'down for the last eight seconds'); assert.ok(Math.max(...late) - Math.min(...late) > 0.03, 'and breathing'); assert.ok(parts(P[P.length - 1]).up > 0.99, 'on its feet after');
    for (let i = 1; i < P.length; i++) { const a = parts(P[i - 1]), b = parts(P[i]); assert.ok(Math.abs(a.up - b.up) < 0.2 && Math.abs(a.down - b.down) < 0.2, 'frame ' + i + ' jumps ' + JSON.stringify([a, b])); assert.ok(Math.abs(P[i].a.w + (P[i].b ? P[i].b.w : 0) - 1) < 1e-6, 'whole weights'); }
  }
  assert.ok(play(3, [[3, ST.IDLE, false, 0], [14, ST.IDLE, true, 0]], false).some((p) => parts(p).asleep > 0.9), 'the driver alone would have it asleep');
});
test('one asleep that lies low lifts its head over half a second, and after it lays it down again; one that never lies low is left alone', () => {
  const P = play(9, [[8, ST.REST, false, 0], [4, ST.REST, true, 0], [6, ST.REST, false, 0]]), n = (s) => P[Math.round(s / DT)]; for (const p of P) p.low = false;
  assert.ok(parts(n(7.9)).asleep > 0.99); assert.ok(parts(n(8.3)).asleep < 0.9 && parts(n(8.3)).asleep > 0.1); assert.ok(parts(n(11)).asleep < 0.01); assert.ok(parts(n(17.5)).asleep > 0.99);
  for (let i = 241; i < P.length; i++) assert.ok(Math.abs(parts(P[i]).asleep - parts(P[i - 1]).asleep) < 0.12, 'frame ' + i);
  const crowd = makeCrowd({ info }), low = makeLieLow({ info }), p = crowd.step(DT, [{ id: 4, kind: 'raptor', model: 'm', state: ST.REST, v: 0, x: 0, z: 0, s: 1 }]).get(4); assert.equal(low.step(4, false, 'm', p, DT), p);
});
test('bolting or walking off, it is on its feet and stepping within a second, and does not slide along on its belly while it gets up as the driver alone has it', () => {
  // (how far it goes, in metres, by how far down it still is)
  const slid = (id, v, on) => { const P = play(id, [[2, ST.IDLE, false, 0], [9, ST.IDLE, true, 0], [4, v > 6 ? ST.FLEE : ST.WANDER, false, v]], on); for (let i = 1; on && i < P.length; i++) assert.ok(Math.abs(parts(P[i]).down - parts(P[i - 1]).down) < 0.25, 'no jump at ' + i); return P.slice(Math.round(11 / DT)).reduce((s, p) => s + v * DT * (parts(p).down + parts(p).asleep), 0); };
  for (const id of [3, 57, 208]) { const bolt = slid(id, 14, true), was = slid(id, 14, false), walk = slid(id, 1.5, true); assert.ok(bolt < 5.5 && was > 10, 'bolting: ' + bolt.toFixed(1) + ' m against ' + was.toFixed(1)); assert.ok(walk < 1.1, 'walking off: ' + walk.toFixed(1)); }
});
test('two side by side lying low do not breathe in step', () => {
  const t = (id) => play(id, [[2, ST.IDLE, false, 0], [30, ST.IDLE, true, 0]]).slice(-300).map((p) => p.a.t), A = t(11), B = t(12); assert.ok(Math.max(...A.map((x, i) => Math.abs(x - B[i]))) > 0.05);
});
