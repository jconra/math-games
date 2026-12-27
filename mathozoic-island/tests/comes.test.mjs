// Never left behind (src/comes.js, src/round.js, src/follow.js), and never in the middle of what you look at.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeRound } from '../src/round.js'; import { makeComes } from '../src/comes.js'; import { makeFollow, inTheWay, FAR } from '../src/follow.js';
// (a world of round things: a straight walk is clear if it keeps `r` off each)
const world = (things, r = 0.3) => (ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1; return things.every(([x, z, q]) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)); return Math.hypot(ax + dx * t - x, az + dz * t - z) >= q + r; }); };
const wall = []; for (let x = -4; x <= 4; x += 0.5) wall.push([x, 5, 0.4]);
test('another way round is found, a little work at a time, and every leg of it can be walked', () => {
  const clear = world(wall), R = makeRound({ clear }); R.begin([0, 0], [0, 9]); let w = null, n = 0; while (w === null && n++ < 500) w = R.work(40); assert.ok(Array.isArray(w), 'found'); let a = [0, 0]; for (const b of w) { assert.ok(clear(...a, ...b), a + ' to ' + b); a = b; } assert.deepEqual(a, [0, 9]);
  const shut = makeRound({ clear: world([...Array(40)].map((_, i) => [Math.sin(i / 40 * 6.283) * 3, Math.cos(i / 40 * 6.283) * 3, 0.4])) }); shut.begin([0, 0], [0, 9]); let r = null, k = 0; while (r === null && k++ < 500) r = shut.work(40); assert.equal(r, false);
});
// (you walked along `you(t)`, your partner stopped by the things)
function go(things, you, secs, start, { clear = world(things), view = () => true, body = world(things, 0.29) } = {}) {
  const F = makeFollow({}), C = makeComes({ follow: F, clear }), me = { x: start[0], z: start[1] }, out = []; let p = you(0); for (let i = 1; i < secs * 30; i++) { const q = you(i / 30), speed = Math.hypot(q[0] - p[0], q[1] - p[1]) * 30, heading = speed > 0.05 ? Math.atan2(q[0] - p[0], q[1] - p[1]) : 0; p = q; const g = C.step(1 / 30, { you: { x: q[0], z: q[1], heading, speed }, me, inView: view }); let moved = 0; if (g && g.leap) { me.x = g.leap[0]; me.z = g.leap[1]; } else if (g) { const d = Math.hypot(g.x - me.x, g.z - me.z), k = d > 1e-6 ? Math.min(d, g.v / 30) / d : 0, x = me.x + (g.x - me.x) * k, z = me.z + (g.z - me.z) * k; if (body(me.x, me.z, x, z)) { moved = Math.hypot(x - me.x, z - me.z); me.x = x; me.z = z; } } out.push({ t: i / 30, d: Math.hypot(me.x - q[0], me.z - q[1]), wants: g && !g.leap ? g.v : 0, moved, leap: !!(g && g.leap), me: { ...me } }); } return { out, C }; }
test('caught behind something their own eyes do not see, they stop, find another way and come', () => {
  // (they believe the way is clear; it is not: a wall felt only by walking at it)
  const seenClear = () => true, body = world(wall, 0.29); let real = world(wall); const clear = (ax, az, bx, bz) => (Math.hypot(bx - ax, bz - az) < 1 ? real(ax, az, bx, bz) : seenClear()); const { out, C } = go(wall, (t) => [0, Math.min(9, 2 + t * 2)], 30, [0, 0], { clear, body }); assert.ok(C.ways >= 1, 'no way looked for'); assert.ok(out.at(-1).d < 4, 'left ' + out.at(-1).d);
  let spot = 0, most = 0; for (const o of out) { spot = o.wants > 0.3 && o.moved < 1e-4 ? spot + 1 / 30 : 0; most = Math.max(most, spot); } assert.ok(most < 0.9, `walked on the spot ${most} s`);
});
test('shut in with no way out, they stand, and when you are far off they go on from your tracks behind you, unseen', () => {
  const ring = [...Array(40)].map((_, i) => [Math.sin(i / 40 * 6.283) * 3, Math.cos(i / 40 * 6.283) * 3, 0.4]), you = (t) => [0, 6 + t * 3], { out, C } = go(ring, you, 30, [0, 0], { view: () => false }); assert.equal(C.leaps, 1); assert.ok(out.at(-1).d < 12, 'left ' + out.at(-1).d); const l = out.find((o) => o.leap); assert.ok(l.d > FAR.back[0] - 0.5 && l.d < FAR.back[1] + 0.5);
  assert.equal(go(ring, you, 30, [0, 0], { view: () => true }).C.leaps, 0, 'never before your eyes'); let spot = 0; for (const o of out) if (o.wants > 0.3 && o.moved < 1e-4) spot += 1 / 30; assert.ok(spot < 12);
});
test('a fence between you with no way through it, and you not far off: after a good while they go on from your tracks all the same, unseen; not sooner, and never before your eyes', () => {
  const run = (kept, view, secs) => { const F = makeFollow({}), C = makeComes({ follow: F, clear: () => false }), me = { x: 0, z: 0 }; let t = 0, at = null; for (let z = 0; z <= 18; z += 0.1) F.track({ x: 0, z }); for (; t < secs && !at; t += 1 / 30) { const g = C.step(1 / 30, { you: { x: 0, z: 18, heading: 0, speed: 0 }, me, inView: view, kept }); if (g?.leap) at = [t, g.leap]; } return at; };
  const l = run(true, () => false, 60); assert.ok(l && l[0] > FAR.kept - 1 && l[0] < FAR.kept + 2, 'after ' + l?.[0]); const d = Math.hypot(l[1][0], l[1][1] - 18); assert.ok(d >= FAR.back[0] && d <= FAR.back[1], d + ' m off'); assert.equal(run(false, () => false, 60), null); assert.equal(run(true, () => true, 60), null);
});
test('you stand and look: they are not in the middle of it, nor close before your eyes', () => {
  for (const [eye, start] of [[[0, 0], [0.2, 1.2]], [[0.4, -2.5], [0.6, -1.4]], [[0, 0], [0, 2.4]]]) { const F = makeFollow({}), me = { x: start[0], z: start[1] }, you = { x: 0, z: 0, heading: 0, speed: 0 }, sight = { eye, yaw: 0 }; assert.ok(inTheWay(sight, you, me.x, me.z)); let least = 9, v = 0; for (let i = 0; i < 30 * 8; i++) { const f = F.step(1 / 30, { you, me, sight }); if (f) { const d = Math.hypot(f.x - me.x, f.z - me.z), k = d > 1e-6 ? Math.min(d, f.v / 30) / d : 0; me.x += (f.x - me.x) * k; me.z += (f.z - me.z) * k; v = f.v; } else v = 0; least = Math.min(least, Math.hypot(me.x, me.z)); } assert.ok(!inTheWay(sight, you, me.x, me.z), 'still at ' + JSON.stringify(me)); assert.equal(v, 0); assert.ok(least > 0.8 || least >= Math.hypot(...start) - 0.01, 'brushed by you at ' + least); }
});
test('up a bank, slid back and up again: that is being held too', () => {
  const F = makeFollow({}), C = makeComes({ follow: F, clear: () => true }), me = { x: 0, z: 0 }; let secs = 0, z = 0, up = 1; for (; secs < 10 && !C.round.on && !C.way; secs += 1 / 30) { const g = C.step(1 / 30, { you: { x: 0, z: 4 + secs * 3, heading: 0, speed: 3 }, me }); if (!g || g.leap) continue; z += up * g.v / 30; if (z > 0.6) up = -1; if (z < 0) up = 1; me.z = z; } assert.ok(secs < 4.5, 'after ' + secs);
  // (and someone simply following a winding way is not)
  const G = makeFollow({}), D = makeComes({ follow: G, clear: () => true }), q = { x: 0, z: -2 }; for (let t = 0; t < 60; t += 1 / 30) { const you = { x: Math.sin(t / 3) * 6, z: t * 0.8, heading: Math.atan2(Math.cos(t / 3) * 2, 0.8), speed: Math.hypot(Math.cos(t / 3) * 2, 0.8) }, g = D.step(1 / 30, { you, me: q }); if (g && !g.leap) { const d = Math.hypot(g.x - q.x, g.z - q.z), k = d > 1e-6 ? Math.min(d, g.v / 30) / d : 0; q.x += (g.x - q.x) * k; q.z += (g.z - q.z) * k; } } assert.equal(D.ways, 0);
});
test('left half a metre from you, on whichever side, they step clear once you stand still, and never nearer on the way', () => {
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, F = makeFollow({}), me = { x: Math.sin(a) * 0.5, z: Math.cos(a) * 0.5 }, you = { x: 0, z: 0, heading: 0, speed: 0 }, sight = { eye: [0.4, -2.5], yaw: 0 }; let least = 9; for (let i = 0; i < 30 * 6; i++) { const f = F.step(1 / 30, { you, me, sight }); if (f) { const d = Math.hypot(f.x - me.x, f.z - me.z), s = d > 1e-6 ? Math.min(d, f.v / 30) / d : 0; me.x += (f.x - me.x) * s; me.z += (f.z - me.z) * s; } least = Math.min(least, Math.hypot(me.x, me.z)); } assert.ok(least > 0.47, `${k}: ${least}`); assert.ok(Math.hypot(me.x, me.z) > 1.2, `${k} stands at ${Math.hypot(me.x, me.z)}`); }
});
test('right up against you where no place beside you can be walked to, they still find one further off', () => {
  // (only a strip half a metre wide, along the way you look, can be walked: a gap between boulders)
  const clear = (ax, az, bx, bz) => Math.abs(bx) < 0.25, F = makeFollow({}), me = { x: 0, z: 0.6 }, you = { x: 0, z: 0, heading: 0, speed: 0 }, sight = { eye: [0, -2.5], yaw: 0 }; for (let i = 0; i < 30 * 5; i++) { const f = F.step(1 / 30, { you, me, sight, clear }); if (f) { const d = Math.hypot(f.x - me.x, f.z - me.z), s = d > 1e-6 ? Math.min(d, f.v / 30) / d : 0; me.x += (f.x - me.x) * s; me.z += (f.z - me.z) * s; } } assert.ok(me.z > 0.9, 'stands at ' + me.z);
});
test('something left lying between you and them: while you stand, they stand (the critic of slice 2, fault 3: round and round beside a felled trunk)', () => {
  // (a trunk four metres long lies across at z = 1, felled between you two: nobody steps over it, or sees a way past)
  const cross = (ax, az, bx, bz) => { for (let i = 0; i <= 20; i++) { const x = ax + (bx - ax) * i / 20, z = az + (bz - az) * i / 20; if (Math.abs(z - 1) < 0.5 && Math.abs(x) < 4) return true; } return false; }, clear = (...a) => !cross(...a);
  for (const start of [[0, 2.4], [0.8, 2.0], [-1.5, 2.2], [0, 3.2]]) for (const walked of [false, true]) {
    const F = makeFollow({}), C = makeComes({ follow: F, clear }), me = { x: start[0], z: start[1] }; if (walked) for (let k = 0; k < 40; k++) F.track({ x: 5 - k * 0.12, z: 2.2 - k * 0.05 }); let far = 0, first = 0;
    for (let i = 0; i < 30 * 14; i++) { const g = C.step(1 / 30, { you: { x: 0, z: 0, heading: 0, speed: 0 }, me: { ...me }, sight: { eye: [0, -3], yaw: 0 } }); if (g && g.v) { const l = Math.hypot(g.x - me.x, g.z - me.z), s = Math.min(l, g.v / 30); if (l > 1e-6) { const nx = me.x + (g.x - me.x) / l * s, nz = me.z + (g.z - me.z) / l * s; if (clear(me.x, me.z, nx, nz)) { me.x = nx; me.z = nz; } } if (i > 150) far += s; else first += s; } }
    assert.ok(far < 0.3, 'still going after five seconds: ' + far.toFixed(1) + ' m from ' + start);
  }
});
test('a lake you came over by canoe is on your tracks too: they are put down on dry land behind you, never in it', () => {
  // (you paddle from z 0 to 40 over water between 2 and 40, then walk on inland)
  const dry = (x, z) => z < 2 || z > 40, at = (dry) => { const F = makeFollow({}); let z = 0; for (; z < 90; z += 0.1) { F.track({ x: 0, z }); if (z < 42) continue; const p = F.leap(1 / 15, z, () => false, dry); if (p) return { p, z }; } return null; };
  const a = at(undefined), b = at(dry); assert.ok(a.p[1] < 40 && a.p[1] > 2, 'before: in the lake at ' + a.p[1]); assert.ok(b && dry(...b.p), 'on dry land ' + JSON.stringify(b)); assert.ok(b.z < 40 + FAR.back[0] + 3, 'and soon: when you are ' + (b.z - 40).toFixed(1) + ' m inland');
});
