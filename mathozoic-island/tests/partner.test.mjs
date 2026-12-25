// Where your partner walks and waits: showing the way (src/guide.js) and coming with you (src/follow.js).
import test from 'node:test'; import assert from 'node:assert/strict';
import { roundOff, makeWay, makeGuide, makeArrive, LEAD, STEP } from '../src/guide.js';
import { makeFollow, offStep, FOLLOW } from '../src/follow.js';
import { WAY, WINDOW } from '../../labs/wormhole/places.js';

const way = makeWay(roundOff([[2.35, -11.35], ...WAY.slice(2, -1).map((p) => [p[0], p[2]]), [WINDOW.beside[0][0], WINDOW.beside[0][2]]], 0.9));
// (your partner walked to the point the guide gives, as the page walks them; you by `you(t, me)`)
function lead(secs, you, sees = () => true) { const G = makeGuide(way), me = [...way.points[0]], out = []; let v = 0; for (let i = 0; i < secs * 30; i++) { const t = i / 30, y = you(t, me), g = G.step(1 / 30, { me, you: y, sees: (x, z) => sees(x, z, y) }); v += Math.max(-9 / 30, Math.min(9 / 30, g.v - v)); const d = Math.hypot(g.to[0] - me[0], g.to[1] - me[1]); if (d > 1e-6) { const k = Math.min(d, v / 30) / d; me[0] += (g.to[0] - me[0]) * k; me[1] += (g.to[1] - me[1]) * k; } out.push({ t, me: [...me], you: y, waits: g.waits, done: g.done, d: G.d }); } return out; }
const along = (d) => way.at(Math.max(0, d));

test('the way is the lab\'s own, its corners rounded: from the table, round the hallway, to the place beside the window', () => {
  assert.ok(way.long > 45 && way.long < 66, 'long ' + way.long); assert.deepEqual(way.points.at(-1).map((v) => +v.toFixed(2)), [WINDOW.beside[0][0], WINDOW.beside[0][2]].map((v) => +v.toFixed(2)));
  for (let i = 2; i < way.points.length; i++) { const [a, b, c] = way.points.slice(i - 2, i + 1), q = Math.abs(Math.atan2(Math.sin(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])), Math.cos(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])))); assert.ok(q < 0.35, 'a turn of ' + q.toFixed(2) + ' at point ' + i); assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) < STEP * 2.2); }
});
test('walking behind them, you are brought all the way with no stop', () => { const r = lead(60, (t) => along(t * 1.5 - 4)); assert.ok(r.at(-1).done); assert.ok(!r.some((x) => x.waits)); });
test('you stay behind: they stop no more than a few metres off, and go on when you come', () => {
  const stay = lead(40, () => along(0)); const last = stay.at(-1); assert.ok(last.waits); assert.ok(last.d > 3 && last.d < LEAD.far + 0.8, 'stopped at ' + last.d); assert.equal(stay.at(-1).d, stay.at(-300).d);
  const come = lead(90, (t) => along(t < 20 ? 0 : (t - 20) * 1.5)); assert.ok(come.some((x) => x.waits)); assert.ok(come.at(-1).done);
});
test('never further ahead than you can see: they do not walk on to a place hidden from you', () => {
  // (a wall: you stay at the start and see nothing beyond the first 3 m of the way)
  const r = lead(30, () => along(0), (x, z, y) => way.along(x, z) < 3); assert.ok(r.at(-1).d < 3.2 && r.at(-1).d > 1.5, 'stopped at ' + r.at(-1).d);
});
test('you run ahead: they are not left waiting for you', () => { const r = lead(60, (t) => along(t * 4)); assert.ok(r.at(-1).done); });

test('nobody waits in a doorway: with you stood beside the frame, they go on through and wait beyond it', () => {
  const k = way.along(0, -10), G = makeGuide(way, { doors: [k] }), me = way.at(k - 1.6), you = [1.06, -10.54]; let g;
  // (through a wall nothing is seen: from beside the door, only this side of it)
  const sees = (x, z) => z < -10; for (let i = 0; i < 300; i++) { g = G.step(1 / 30, { me, you, sees }); const d = Math.hypot(g.to[0] - me[0], g.to[1] - me[1]) || 1; me[0] += (g.to[0] - me[0]) / d * g.v / 30; me[1] += (g.to[1] - me[1]) / d * g.v / 30; }
  assert.ok(g.waits, 'waits for you'); const past = way.along(me[0], me[1]) - k; assert.ok(past > 1.3 && past < 1.8, 'clear of the doorway: ' + past);
});
test('the last steps: to a place beside you, another if you stand in it, and never pushing at you for ever', () => {
  const spots = [[-0.75, 7.5], [0.72, 7.2], [0.05, 8.35]], straight = (a, b) => [b];
  const come = (you, stop = () => false) => { const A = makeArrive({ spots, path: straight }), me = [0, 8.9]; let secs = 0; while (!A.done && secs < 60) { const g = A.step(1 / 30, { me, you }), d = Math.hypot(g.to[0] - me[0], g.to[1] - me[1]), k = d > 1e-6 ? Math.min(d, g.v / 30) / d : 0, n = [me[0] + (g.to[0] - me[0]) * k, me[1] + (g.to[1] - me[1]) * k]; if (!stop(n)) { me[0] = n[0]; me[1] = n[1]; } secs += 1 / 30; } return { me, secs, done: A.done }; };
  assert.deepEqual(come([0, 7.45]).me.map((v) => +v.toFixed(1)), [-0.7, 7.6]); assert.ok(Math.hypot(come([-0.7, 7.5]).me[0] - 0.72, come([-0.7, 7.5]).me[1] - 7.2) < 0.15, 'the other side');
  const shut = come([0, 7.45], () => true); assert.ok(shut.done && shut.secs < 8, 'gave up after ' + shut.secs);
});

// ── outside ──
function walk(secs, you, clear = () => true, start = [0, -2]) { const F = makeFollow({}), me = { x: start[0], z: start[1] }, out = []; let p = you(0); for (let i = 1; i < secs * 30; i++) { const q = you(i / 30), speed = Math.hypot(q[0] - p[0], q[1] - p[1]) * 30, heading = speed > 0.05 ? Math.atan2(q[0] - p[0], q[1] - p[1]) : 0; p = q; const f = F.step(1 / 30, { you: { x: q[0], z: q[1], heading, speed }, me, clear }); if (f) { const d = Math.hypot(f.x - me.x, f.z - me.z), k = d > 1e-6 ? Math.min(d, f.v / 30) / d : 0; me.x += (f.x - me.x) * k; me.z += (f.z - me.z) * k; } out.push({ d: Math.hypot(me.x - q[0], me.z - q[1]), me: { ...me }, v: f ? f.v : 0 }); } return out; }
test('they come along a few steps off, never on top of you and never lost', () => { const r = walk(60, (t) => [0, t * 1.6]); const late = r.slice(300); assert.ok(late.every((x) => x.d > 1.2 && x.d < 4.5), 'between ' + Math.min(...late.map((x) => x.d)) + ' and ' + Math.max(...late.map((x) => x.d))); });
test('you run: they run', () => { const r = walk(30, (t) => [0, t * 4.6]); assert.ok(r.at(-1).d < 9, 'left ' + r.at(-1).d); assert.ok(r.at(-1).v > 3.5); });
test('you stand: they stand near you, and stay standing for a step or two of yours', () => { const r = walk(40, (t) => [0, Math.min(t * 1.6, 12) + (t > 25 ? 0.5 : 0)]); assert.equal(r.at(-1).v, 0); assert.ok(r.at(-1).d > 0.9 && r.at(-1).d < FOLLOW.go); assert.ok(r.slice(-250).every((x) => x.v === 0)); });
test('round a wall they come by your own tracks', () => {
  // (a wall along x = 1, z below 6; you go round its end)
  const clear = (ax, az, bx, bz) => { for (let i = 0; i <= 40; i++) { const x = ax + (bx - ax) * i / 40, z = az + (bz - az) * i / 40; if (Math.abs(x - 1) < 0.35 && z < 6) return false; } return true; };
  const you = (t) => { const d = t * 1.5, up = 8, over = 3; return d < up ? [0, d] : d < up + over ? [d - up, up] : [over, Math.max(0, up - (d - up - over))]; }, r = walk(40, you, clear); assert.ok(r.at(-1).me.x > 1.4, 'still behind the wall at ' + JSON.stringify(r.at(-1).me)); assert.ok(r.every((x) => !(Math.abs(x.me.x - 1) < 0.3 && x.me.z < 5.9)));
});
test('two walkers beside each other never stay in step', () => {
  // (both at one speed and begun together: after a while the feet of one land between the other's, and it is held there; at most 5 in 100 fast or slow)
  let a = 0, b = 0.02, worst = 0; for (let i = 0; i < 30 * 40; i++) { const k = offStep(a, b); assert.ok(Math.abs(k - 1) <= 0.0501); a = (a + 1 / 30) % 1; b = (b + k / 30) % 1; if (i > 30 * 15) { const q = (((b - a) * 2) % 1 + 1) % 1; worst = Math.max(worst, Math.abs(q - 0.5)); } } assert.ok(worst < 0.2, 'nearest to in step: ' + worst);
});
test('someone at their heels who goes by starts and stops does not set them walking and running by turns', () => {
  const G = makeGuide(way, { on: true }); let d = 0, least = 9, most = 0; for (let i = 0; i < 30 * 5; i++) { const me = way.at(d), g = G.step(1 / 30, { me, you: way.at(d - 1.5), pace: i % 20 < 10 ? 4.6 : 0 }); d += g.v / 30; if (i > 5) { least = Math.min(least, g.v); most = Math.max(most, g.v); } } assert.ok(least > 2.1 && most <= LEAD.most, `${least} ${most}`);
  let v = 9; for (let i = 0; i < 60; i++) { const me = way.at(d), g = G.step(1 / 30, { me, you: way.at(d - 1.5), pace: 1.4 }); d += g.v / 30; assert.ok(v - g.v < 0.05 || i === 0); v = g.v; } assert.equal(v, LEAD.speed);
});
