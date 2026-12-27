// the scary start (src/taken.js): when it is so, what happens when, where it stands before the door at every landing place and that its way off is past every trunk, and how he hangs
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34'; import { inClearing, LANDING } from '../../labs/dino/clearing.js?v=2'; import { plantJungle, drawnHeight } from '../../labs/dino/jungle.js?v=9'; import { hiders, lightFrom } from '../../labs/dino/firstsight.js?v=4'; import { PICKS } from '../src/place.js';
import { TAKEN, WAY, frightFrom, happens, makeTaken, whereStands, wayOff, along, makeSwing, SWING, limbs, hardAt } from '../src/taken.js?v=1';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url))), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), DEG = Math.PI / 180;
const places = PICKS.map((n) => { const C = { ...LANDING[n], r: 12.5 }, K = inClearing(L, C), h = C.heading; return { n, L: K, planted: plantJungle(K, { step: 1, more: 1 }), ground: drawnHeight(K, 1), door: { x: C.x + Math.sin(h) * 10, z: C.z + Math.cos(h) * 10, y: C.y, heading: h } }; });

test('only on Scary, only in a new game, never from a save', () => {
  for (const scare of ['friendly', 'adventure', null, undefined, 'scary']) for (const fresh of [true, false]) assert.equal(happens({ scare, fresh }), scare === 'scary' && fresh);
  assert.equal(happens({ scare: 'scary', fresh: false, asked: true }), true); assert.equal(happens({ scare: 'friendly', asked: true }), false); assert.equal(happens(), false);
});
const run = (see, secs = 30) => { const T = makeTaken(), got = []; for (let t = 0; t < secs; t += 0.05) for (const e of T.step(0.05, see(t, T))) got.push([e, t]); return { T, got, when: Object.fromEntries(got) }; };
test('it waits for the door; then it rumbles, looks at you for two seconds, and goes: each once, whether the door is shut again or not', () => {
  assert.deepEqual(run(() => ({ door: 0, near: 14 }), 200).got, []);
  for (const shut of [99, 3]) { const { got, when, T } = run((t) => ({ door: t < 5 ? 0 : t > 5 + shut ? 0 : 1, near: 14 })); assert.deepEqual(got.map((g) => g[0]), ['rumbles', 'looks', 'goes']); assert.ok(when.goes - when.looks > TAKEN.holds && when.goes < 5 + 9); assert.equal(T.state, 'goes'); }
});
test('walk toward it and it goes sooner', () => { const a = run(() => ({ door: 1, near: 14 })).when, b = run((t) => ({ door: 1, near: t > 1 ? 6.5 : 12 })).when; assert.ok(b.goes < a.goes - 2, `${b.goes} against ${a.goes}`); assert.ok(b.rumbles <= b.looks && b.looks < b.goes); });

test('at every landing place it stands before the door, side on or its head a little nearer, plain to see, in no trunk, on ground it could stand on', () => {
  for (const P of places) {
    const s = whereStands(P), name = `place ${P.n}`; assert.ok(s, name); const dx = s.nose[0] - P.door.x, dz = s.nose[1] - P.door.z, d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - P.door.heading) / DEG;
    console.log(name, 'nose', d.toFixed(1), 'm,', a.toFixed(0), 'deg aside, turned', (Math.abs(wrap(s.yaw - P.door.heading)) / DEG - 90).toFixed(0), 'air', s.air.toFixed(2), 'seen: him, head, body', s.seen.map((v) => v.toFixed(2)).join(' '));
    assert.ok(d >= 8.4 && d <= 12.01 && Math.abs(a) < 14, name); assert.ok(s.air > 0.15, `${name}: ${s.air} m from a trunk`); assert.ok(s.seen[0] > 0.8 && s.seen[1] > 0.7 && s.seen[2] > 0.4, `${name}: ${s.seen}`);
  }
});
test('and its way off is on ground, past every trunk, round no corner tighter than it can go, out of sight in the end', () => {
  for (const P of places) {
    const from = whereStands(P), t0 = performance.now(), way = wayOff({ ...P, from }), ms = performance.now() - t0, name = `place ${P.n}`, H = hiders({ L: P.L, planted: P.planted, door: P.door, far: 160 }), trunks = H.filter((p) => p.stem > 0.05); let air = 9, tight = 0, near = 99, wet = 0;
    way.forEach(([x, z, h], i) => { for (const p of trunks) air = Math.min(air, Math.hypot(p.x - x, p.z - z) - p.stem); if (i) tight = Math.max(tight, Math.abs(wrap(h - way[i - 1][2]))); if (i > 4) near = Math.min(near, Math.hypot(x - P.door.x, z - P.door.z)); const c = P.L.cellAt(x, z); if (P.L.water[c] - P.ground(x, z) > 0.7) wet++; });
    const hid = way.findIndex(([x, z], i) => i > 3 && [1, 2.6, 3.6].every((u) => lightFrom(H, P.ground, P.door.x, P.door.y + 1.6, P.door.z, x, P.ground(x, z) + u, z) < 0.25)), end = way[way.length - 1], far = Math.hypot(end[0] - P.door.x, end[1] - P.door.z);
    console.log(name, 'least air by a trunk', air.toFixed(2), 'hid first after', (hid * WAY.step).toFixed(0), 'm, ends', far.toFixed(0), 'm off,', wet, 'wet steps, worked out in', ms.toFixed(0), 'ms');
    assert.ok(air > 0.75, `${name}: ${air}`); assert.ok(tight <= WAY.turn + 1e-9); assert.ok(near > 8, `${name}: ${near} m from the door`); assert.ok(far > 60, name); assert.ok(wet < 6, name);
  }
});
test('along the way: no jumps, and straight on past its end', () => { const way = [[0, 0, 0], [0, 1.5, 0], [0.2, 3, 0.2]]; let q = along(way, 0); for (let s = 0; s < 12; s += 0.1) { const p = along(way, s); assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.15); q = p; } assert.ok(q[1] > 10); });

test('he hangs under where he is held, never still, and swings on when it stops', () => {
  const S = makeSwing(), rest = [], soft = (u) => u * u * (3 - 2 * u), hs = (t) => 3.4 * soft(Math.max(0, Math.min(1, (t - 6) / TAKEN.comes))); let after = 0, twist = 0, lost = 0; for (let t = 0; t < 14; t += 1 / 60) { const u = t * 2 * Math.PI, k = hardAt(t); S.step(1 / 60, [hs(t), 3.5, 0], 1.2 * soft(Math.max(0, Math.min(1, (t - 6) / TAKEN.comes))), [Math.sin(u * 0.87) * k, Math.sin(u * 0.71 + 1) * k * 0.8], Math.sin(u * 0.29) * k); if (t > 1 && t < 6) rest.push(S.out); if (t > 6 + TAKEN.comes && t < 10) after = Math.max(after, S.out); if (t > 12) twist = Math.max(twist, Math.abs(wrap(S.yaw - 1.2))); lost = Math.max(lost, Math.abs(Math.hypot(...S.d) - 1)); }
  console.log('hanging, most', (Math.max(...rest) / DEG).toFixed(0), 'after its head has come round', (after / DEG).toFixed(0), 'turned off by', (twist / DEG).toFixed(0)); assert.ok(Math.max(...rest) < 20 * DEG && Math.max(...rest) > 2 * DEG, `hanging: ${Math.max(...rest) / DEG}`); assert.ok(after > 8 * DEG && after < 45 * DEG, `after: ${after / DEG}`); assert.ok(twist < 0.9, `turned ${twist}`); assert.ok(lost < 1e-6);
  for (const dt of [1 / 144, 1 / 30, 0.1]) { const Q = makeSwing(); for (let t = 0; t < 10; t += dt) Q.step(dt, [t < 5 ? t * 3 : 15, 3.5, 0], 0, [0, 0]); assert.ok(Q.out < 1.2 && Number.isFinite(Q.yaw), `at ${dt}: ${Q.out}`); }
});
test('his legs and arms: always at it, each in its own time, no further than he is long', () => {
  const B = { a: 0.42, b: 0.47, w: 0.1, u: 0.3, f: 0.27 }; let most = 0, apart = 0; for (let t = 0; t < 20; t += 0.05) { const { legs, arms } = limbs(t, hardAt(t), B); for (const [x, y, z] of legs) { assert.ok(Math.hypot(Math.abs(x) - B.w, y, z) < B.a + B.b + 1e-6); assert.ok(y < -0.3); } for (const [x, y, z] of arms) most = Math.max(most, Math.hypot(Math.abs(x) - 0.18, y, z)); apart = Math.max(apart, Math.abs(legs[0][2] - legs[1][2])); } assert.ok(most < B.u + B.f, `a hand ${most} m from its shoulder`); assert.ok(apart > 0.4);
});
test('an animal near it runs off without coming nearer first: on the way it faces, unless it faces the danger', () => {
  const X = { x: 0, z: 0 }, way = (q) => { const f = frightFrom(q, X), d = Math.hypot(q.x - f.x, q.z - f.z); return [(q.x - f.x) / d, (q.z - f.z) / d]; };
  for (let i = 0; i < 24; i++) for (const heading of [0, 0.9, 2, 3, -1.4, -2.6]) { const b = i / 24 * 2 * Math.PI, q = { x: Math.sin(b) * 12, z: Math.cos(b) * 12, heading }, w = way(q), u = [q.x / 12, q.z / 12]; assert.ok(w[0] * u[0] + w[1] * u[1] > 0.2, `at ${b.toFixed(1)}, facing ${heading}`); }
  const side = way({ x: 12, z: 0, heading: 0 }); assert.ok(side[1] > 0.7, 'one standing square to it goes ahead'); assert.deepEqual(frightFrom({ x: 12, z: 0, heading: -Math.PI / 2 }, X), X);
});
