// the scary start (src/taken.js): when it is so, what happens when, where it stands before the door at every landing place and that its way off is past every trunk, and how he hangs
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url'; import { readFileSync } from 'node:fs';
import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34'; import { inClearing, LANDING } from '../../labs/dino/clearing.js?v=2'; import { plantJungle, drawnHeight } from '../../labs/dino/jungle.js?v=10'; import { hiders, lightFrom } from '../../labs/dino/firstsight.js?v=4'; import { PICKS } from '../src/place.js';
import { wayOn, paceOf, makeGone, solidOf, closerBy, islandRests, TAKEN, WAY, frightFrom, happens, tooLate, makeTaken, whereStands, wayOff, along, makeSwing, SWING, limbs, hardAt } from '../src/taken.js?v=2';
import { pastFaces } from '../src/stops.js'; import { inside, BODY } from '../../labs/dino/walk.js?v=5';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url))), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), DEG = Math.PI / 180;
const places = PICKS.map((n) => { const C = { ...LANDING[n], r: 12.5 }, K = inClearing(L, C), h = C.heading; return { n, L: K, planted: plantJungle(K, { step: 1, more: 1 }), ground: drawnHeight(K, 1), door: { x: C.x + Math.sin(h) * 10, z: C.z + Math.cos(h) * 10, y: C.y, heading: h } }; });

test('only on Scary, only in a new game, never from a save', () => {
  for (const scare of ['friendly', 'adventure', null, undefined, 'scary']) for (const fresh of [true, false]) assert.equal(happens({ scare, fresh }), scare === 'scary' && fresh);
  assert.equal(happens({ scare: 'scary', fresh: false, asked: true }), true); assert.equal(happens({ scare: 'friendly', asked: true }), false); assert.equal(happens(), false);
});
test('ready only after the door was pushed (a slow machine): it is not begun, for it would appear out of nothing; the page for trying it, whose door is open from the start, has it all the same', () => {
  assert.equal(tooLate({ pushed: false }), false); assert.equal(tooLate({ pushed: true }), true); assert.equal(tooLate({ pushed: true, asked: true }), false); assert.equal(tooLate(), false);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), i = main.indexOf('m.makeTakenView({'); assert.match(main.slice(i, i + 900), /if \(tooLate\(\{ pushed, asked: [^\n]*\}\)\) \{ k\.dispose\(\); return; \} taken = k;/);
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
test('made Friendly in the middle of it, it is over: it goes on for nothing but Scary', () => {
  for (const scare of ['friendly', 'adventure', null]) assert.equal(happens({ scare, fresh: true }), false); assert.equal(happens({ scare: 'scary', fresh: true }), true);
});
test('it is let go only when nothing of it has been seen for a while, however far off it is; and in the haze', () => {
  const G = makeGone(); for (let i = 0; i < 6000; i++) assert.equal(G(0.1, { d: 40 + i * 0.2, seen: true }), false); let t = 0; while (!G(0.1, { d: 120, seen: false })) t += 0.1; assert.ok(t > 1.2 && t < 2);
  const N = makeGone(); for (let i = 0; i < 100; i++) assert.equal(N(0.1, { d: 20, seen: false }), false, 'never so near'); assert.equal(makeGone()(0.1, { d: TAKEN.haze + 1, seen: true }), true);
});
test('over the real land, at the most open landing place: it walks on past every trunk till it is out of sight', async () => {
  const { loadLand } = await import('../../labs/ecosystem-rt/island.js'), { inClearing, LANDING } = await import('../../labs/dino/clearing.js'), { plantJungle, drawnHeight } = await import('../../labs/dino/jungle.js'), { hiders } = await import('../../labs/dino/firstsight.js'), { fileURLToPath } = await import('node:url');
  const C = { ...LANDING[5], r: 12.5 }, L = inClearing(await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url))), C), ground = drawnHeight(L, 1), planted = plantJungle(L, { step: 1, more: 1 }), door = { x: C.x + Math.sin(C.heading) * 10, z: C.z + Math.cos(C.heading) * 10, y: C.y, heading: C.heading };
  const from = whereStands({ L, ground, planted, door }), way = wayOff({ L, ground, planted, door, from }), n = way.length, wood = hiders({ L, planted, door, far: 260 }).filter((p) => p.stem > 0.05), eye = { x: door.x, y: door.y + 1.6, z: door.z }; for (let i = 0; i < 4; i++) wayOn({ L, ground, planted, way, eye });
  assert.equal(way.length, n + 64); for (let s = 0; s < (way.length - 1) * WAY.step; s += 1.5) { const [x, z] = along(way, s), [x1, z1] = along(way, s + 0.5); assert.ok(Math.abs(Math.hypot(x1 - x, z1 - z) - 0.5) < 0.05, 'no jump at ' + s); assert.ok(!wood.some((p) => Math.hypot(p.x - x, p.z - z) < p.stem + 0.4), 'through a trunk at ' + s); }
  const [x, z] = way[way.length - 1]; assert.ok(Math.hypot(x - door.x, z - door.z) > 120, 'and away');
});
test('nobody runs through it: held by its body and by him who hangs there, and it is off at a run', () => {
  for (const pace of [1.6, 4.6]) for (let k = -12; k <= 12; k++) {
    const X = { x: 0, z: 10.5, yaw: Math.PI / 2 }, T = makeTaken(), me = { x: 0, z: -0.8 }, dt = 1 / 60; let v = 0, deep = 0, was = null, comes = 0, most = 0;
    for (let t = 0; t < 9; t += dt) {
      const him = { x: X.x + Math.sin(X.yaw) * 5.9, z: X.z + Math.cos(X.yaw) * 5.9, y: 2.4 }, all = Math.hypot(me.x - X.x, me.z - X.z); if (was != null) comes = (was - all) / dt; was = all; T.step(dt, { door: 1, near: Math.min(all, Math.hypot(me.x - him.x, me.z - him.z)) }); if (T.state === 'goes') { v = paceOf(v, dt, { all, comes }); X.x += v * dt; } most = Math.max(most, v);
      const S = solidOf(X, 0, him), aim = Math.atan2(X.x + k * 0.5 - me.x, X.z - me.z), before = S.map((s) => inside(s, me.x, me.z, BODY)[0]), [x, z] = pastFaces(S, me.x, me.z, me.x + Math.sin(aim) * pace * dt, me.z + Math.cos(aim) * pace * dt); me.x = x; me.z = z; S.forEach((s, i) => { const m = inside(s, x, z, BODY)[0]; if (m > 0.05) assert.ok(m <= before[i] + 1e-6, 'never further in'); deep = Math.max(deep, m); });
    }
    assert.ok(deep < 0.5, `at ${pace}, toward ${k * 0.5}: ${deep.toFixed(2)} m in`); if (pace > 4) assert.ok(most > 6, 'at a run: ' + most.toFixed(1));
  }
});
test('the island rests in the dark but for the moment its animals need, and whenever nobody looks', () => {
  assert.equal(islandRests({}), true); assert.equal(islandRests({ taken: true, ran: 3 }), false); assert.equal(islandRests({ taken: true, ran: 3, hidden: true }), true); assert.equal(islandRests({ taken: true, ran: TAKEN.herd.runs }), true); assert.equal(islandRests({ pushed: true }), false); assert.equal(islandRests({ pushed: true, ran: 99, taken: true }), false); assert.equal(islandRests({ pushed: true, hidden: true }), true); assert.equal(islandRests({ pushed: true, covered: true }), true); assert.ok(TAKEN.herd.runs / 75 < 0.5, 'not half an hour of its day');
});
test('the picture comes closer slowly, and goes back at once for the pack or a page', () => {
  let z = 1; for (let t = 0; t < 4; t += 1 / 60) z = closerBy(z, 1.35, 1 / 60); assert.ok(z > 1.33 && z <= 1.35); let n = 0; while (z !== 1 && n < 99) { z = closerBy(z, 1.35, 1 / 60, true); n++; } assert.ok(n < 40, n + ' frames'); z = 1.35; for (let t = 0; t < 1; t += 1 / 60) z = closerBy(z, 1, 1 / 60); assert.ok(z > 1.02, 'slowly by itself');
});
