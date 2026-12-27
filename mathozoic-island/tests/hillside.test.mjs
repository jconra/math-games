// TWO PEOPLE ON A HILLSIDE (people.js turnOn, steps.js, slope.js), the game's own bodies on a plain slope with no page. A player saw one of them stand on one leg with the other knee drawn up while he laid
// meat, and the other lean back as if she sat in the air: a turn begun in the middle of a stride kept both feet where the stride had them, half a metre apart up the hill and one still off the ground, for as
// long as the turn took; and the resting clip's back, 7 degrees behind the hips, over knees the hill bends. Left out where three.js is not on this machine (weaponsworld.mjs).
import test from 'node:test'; import assert from 'node:assert/strict'; import { there, ask, world } from './weaponsworld.mjs';
const no = there ? false : 'no three.js here'; let K = null;
async function kit() { if (K) return K; await world({ inv: [] }); const I = (f) => ask('mathozoic-island/src/' + f); return (K = { T: await import('three'), ...(await I('people.js')), ...(await I('slope.js')), lib: await (await ask('pi-nebula/kit/crew.js')).loadCrew() }); }
// a slope of so many degrees, up along +z: frame() is main.js's own order; of(P) says where the shoes are over the ground, the thighs from straight down, and the back from upright (minus: behind the hips)
async function hill(deg, { who = 'me', bump = () => 0 } = {}) {
  const { T, makePeople, makeSlope, lib } = await kit(), up = Math.tan(deg / 57.29578), H = (x, z) => up * z + bump(x, z), V = (...a) => new T.Vector3(...a), walls = { radius: () => 0.28, free: () => true, floorAt: H, move(p, x, z) { p.x += x; p.z += z; p.y = H(p.x, p.z); return Math.hypot(x, z); } };
  const A = await makePeople({ lib, scene: new T.Scene(), walls, places: { way: [V()], seats: [] }, who: { me: { id: 'sam', name: 'a' }, partner: { id: 'mara', name: 'b' } }, others: false, at: V(), heading: 0 }), slope = makeSlope({ THREE: T, height: H }), P = A[who]; A[who === 'me' ? 'partner' : 'me'].place(V(9, 0, 0), 0);
  const frame = (go) => { slope.off(); A.walk(1 / 60, P, go.to || null, go.v || 0, { face: go.face ?? null }); if (P.speed < 0.05) P.pos.y = H(P.pos.x, P.pos.z); slope.on(1 / 60, P, 1, true); };
  const of = () => { const b = P.c.bones, p = (n) => b[n].getWorldPosition(V()), F = [Math.sin(P.heading), Math.cos(P.heading)]; P.c.root.updateMatrixWorld(true); const f = [p('FootL'), p('FootR')], h = [p('UpperLegL'), p('UpperLegR')], k = [p('LowerLegL'), p('LowerLegR')], s = p('UpperArmL').add(p('UpperArmR')).sub(h[0]).sub(h[1]), head = V(0, 0, 1).applyQuaternion(b.Head.getWorldQuaternion(new T.Quaternion()));
    return { over: f.map((q) => q.y - H(q.x, q.z)), thigh: h.map((q, i) => Math.atan2(Math.hypot(k[i].x - q.x, k[i].z - q.z), q.y - k[i].y) * 57.3), back: Math.atan2(s.x * F[0] + s.z * F[1], s.y) * 57.3, rise: Math.abs(f[0].y - f[1].y), nod: Math.asin(head.y) * 57.3 }; };
  return { P, frame, of };
}
test('stopped in the middle of a stride, on a floor or a slope, and turned at once: nobody goes on standing with a leg in the air', { skip: no }, async () => {
  for (const [deg, most] of [[0, 48], [12, 52], [29, 68]]) for (const by of [0.73, -1.8]) for (const more of [0, 0.13, 0.26, 0.39, 0.52, 0.65]) {
    const { P, frame, of } = await hill(deg); P.place(P.pos.clone().set(0, 0, 0), 0); let hangs = 0, late = 0, turned = 0;
    for (let i = 0; i < 1.2 * 60 + more * 60; i++) frame({ to: [P.pos.x, P.pos.z + 5], v: 1.4 });
    for (let i = 0; i < 2.4 * 60; i++) { frame({ face: by }); if (i < 6 || !P.turning?.on) continue; turned++; const q = of(), up = P.turning.out.map((f) => f.up > 0); if ([0, 1].some((j) => !up[j] && q.over[j] > 0.05)) hangs++; if (i > 27) late = Math.max(late, ...q.thigh); }
    const said = `${deg} degrees, turned ${by}, ${more} s into the stride`; assert.ok(turned > 20, said + ': no turn'); assert.ok(hangs / 60 < 0.2, `${said}: a shoe not being lifted hangs in the air for ${(hangs / 60).toFixed(2)} s`); assert.ok(late < most, `${said}: a thigh is drawn up to ${late.toFixed(0)} degrees`);
    const q = of(); assert.ok(q.over.every((v) => Math.abs(v - 0.02) < 0.015), said + ': ends with the shoes at ' + q.over); assert.ok(Math.abs(P.heading - by) < 0.1);
  }
});
test('at rest on a slope they stand upright whichever way they face, and on a floor as the clip has them', { skip: no }, async () => {
  const back = async (deg, face) => { const { P, frame, of } = await hill(deg); P.place(P.pos.clone().set(0, 0, 0), face); let q; for (let i = 0; i < 150; i++) { frame({}); q = of(); } assert.ok(q.over.every((v) => Math.abs(v - 0.02) < 0.012), `${deg} degrees, facing ${face}: the shoes at ${q.over}`); return q.back; };
  const floor = await back(0, 0); assert.ok(floor < -5 && floor > -9, 'the clip leans ' + floor); for (const face of [0, 1.57, 3.14, -0.8]) { assert.ok(Math.abs((await back(0, face)) - floor) < 0.2); for (const deg of [22, 30, 38]) { const b = await back(deg, face); assert.ok(b > -4 && b < 6, `${deg} degrees, facing ${face}: the back is ${b.toFixed(1)}`); } }
});
// so many seconds of going one way, up the hill or down it: of() at each frame, once they are on their way
async function goes(deg, { v = 1.4, down = false, secs = 2.5, ...o } = {}) { const { P, frame, of } = await hill(deg, o), w = down ? -1 : 1, seen = []; P.place(P.pos.clone().set(0, 0, 0), down ? Math.PI : 0); for (let i = 0; i < (secs + 1) * 60; i++) { frame({ to: [P.pos.x, P.pos.z + 5 * w], v }); if (i >= 60) seen.push(of()); } return { P, seen, back: seen.reduce((q, a) => q + a.back, 0) / seen.length, nod: seen.reduce((q, a) => q + a.nod, 0) / seen.length, thigh: Math.max(...seen.map((q) => Math.max(...q.thigh))), low: Math.min(...seen.map((q) => Math.min(...q.over))) }; }
test('up a hill they lean into it, the more the steeper it is, down it about upright; the head level, no shoe in the earth, and no knee drawn up to the belt', { skip: no }, async () => {
  for (const [who, v] of [['me', 1.4], ['partner', 1.4], ['me', 3.6], ['partner', 3.6]]) {
    const floor = await goes(0, { who, v }), some = await goes(15, { who, v }), steep = await goes(29, { who, v }), down = await goes(29, { who, v, down: true }), said = `${who} at ${v} m/s`, all = [floor, some, steep, down].map((q) => q.back.toFixed(1)).join(', ');
    assert.ok(some.back > floor.back + 3 && steep.back > some.back + 4 && steep.back > 6 && steep.back < 20, `${said}: the back on a floor, up 15 and 29 degrees and down 29 is at ${all}`); assert.ok(down.back > -7 && down.back < 3, `${said}: ${all}`);
    for (const q of [some, steep, down]) { assert.ok(Math.abs(q.nod - floor.nod) < 1.5, `${said}: the head is ${(q.nod - floor.nod).toFixed(1)} degrees off its level`); assert.ok(q.low > 0, `${said}: a shoe ${q.low.toFixed(3)} in the earth`); } assert.ok(steep.thigh < (v > 2 ? 98 : 82), `${said}: a thigh comes up to ${steep.thigh.toFixed(0)} degrees`); assert.equal(floor.P.quick ?? 1, 1); assert.ok(steep.P.quick > 1.1, 'shorter steps, and so quicker ones');
  }
});
test('twenty seconds over bumps: nobody nods', { skip: no }, async () => {
  const bump = (x, z) => 0.13 * Math.sin(z * 2.3 + x * 0.7) + 0.09 * Math.sin(z * 4.1 - x * 1.9) + 0.35 * Math.sin(z * 0.55 + 1) + 0.05 * Math.sin(z * 7.7 + x * 3.1); for (const [who, v, most] of [['me', 1.4, 20], ['partner', 3.6, 30]]) { const { seen } = await goes(8, { who, v, bump, secs: 20 }); let quick = 0; for (let i = 6; i < seen.length; i++) quick = Math.max(quick, Math.abs(seen[i].back - seen[i - 6].back) * 10); assert.ok(quick < most, `${who} at ${v} m/s: the back goes ${quick.toFixed(0)} degrees a second`); }
});
// somebody with a weapon up (labs/holo-ui/grip.js, wield.js), weapons.js's own way of walking then, 1.15 m/s with the clip forward or back; dir: the way they step, off the way they aim, null: they stand; aim: off up the hill
async function armed(deg, way, dir, aim, secs = 2.5) {
  const { T, makeSlope } = await kit(), { Grip } = await ask('labs/holo-ui/grip.js'), { hisTool } = await ask('labs/holo-ui/histools.js'), { makeWield } = await ask('mathozoic-island/src/wield.js'), { P, of } = await hill(deg), up = Math.tan(deg / 57.29578), H = (x, z) => up * z, slope = makeSlope({ THREE: T, height: H }), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const g = new Grip(P.c, { ground: H, tools: new T.Group() }), seen = []; g.hold(way, () => new T.Mesh(hisTool(way) || new T.BufferGeometry(), new T.MeshStandardMaterial())); const W = makeWield(g, { ground: H }); P.place(new T.Vector3(), aim); const dt = 1 / 60;
  for (let i = 0; i < (1.5 + secs) * 60; i++) { slope.off(); W.way = way; W.look(aim, 0.1); const go = i > 90 && dir !== null, a = wrap(aim + (dir || 0)), off = wrap(a - aim), back = off > 0.85 || off < -2.2; W.walks = go; if (go) { P.pos.x += Math.sin(a) * 1.15 * dt; P.pos.z += Math.cos(a) * 1.15 * dt; } P.heading = wrap(P.heading + wrap((go ? (back ? a + Math.PI : a) : aim - 0.5) - P.heading) * 0.14);
    W.step(dt); g.before(dt); P.update(dt, { move: { x: 0, y: 0, mag: 0 }, run: false, yaw: P.heading, clip: go ? 'Walk' : 'Stand_Listen', clipSpeed: go ? (back ? -1 : 1) * 1.15 / P.c.stride.Walk : 1, face: null }); P.pos.y = H(P.pos.x, P.pos.z); slope.on(dt, P, 1, false, W.aims); g.after(dt, 0); if (i > 130) seen.push({ ...of(), gun: g.tool.y - P.drawnY, off: Math.max(...['L', 'R'].map((s) => W.last[s].gap)) }); }
  const all = (f) => { const L = seen.flatMap(f); return [Math.min(...L), Math.max(...L)]; }; return { shoes: all((q) => q.over), lower: all((q) => Math.min(...q.over))[1], gun: all((q) => q.gun), back: all((q) => q.back), off: all((q) => q.off)[1] };
}
test('a weapon held up on a hill: whichever way they step no shoe is in the earth or over it, and the weapon, the hands on it and the back are where they are on a floor', { skip: no }, async () => {
  const P = Math.PI, near = (a, b, d) => a.every((v, i) => Math.abs(v - b[i]) < d), say = (L) => L.map((v) => v.toFixed(3)).join(' to ');
  for (const [way, aims, dirs] of [['bow', [0, P / 2, P], [null, 0, P, P / 2, -P / 2]], ['rifle', [0, P], [null, 0, P]], ['spear', [0, P], [null, 0, P / 2]], ['gauss', [0], [null, 0, P]]]) for (const dir of dirs) { const floor = await armed(0, way, dir, 0); for (const aim of aims) {
    const q = await armed(29, way, dir, aim), said = `${way}, ${dir === null ? 'standing' : 'stepping ' + (dir * 57.3).toFixed(0)}, aimed ${(aim * 57.3).toFixed(0)} degrees off uphill`; assert.ok(q.shoes[0] > 0.002, `${said}: a shoe ${q.shoes[0].toFixed(3)} in the earth`); assert.ok(q.shoes[1] < (dir === null ? 0.08 : 0.25) && q.lower < 0.14, `${said}: the shoes are up to ${q.shoes[1].toFixed(3)} over the ground, the lower one ${q.lower.toFixed(3)}`);
    assert.ok(near(q.gun, floor.gun, 0.008), `${said}: the weapon is at ${say(q.gun)} over the feet, on a floor at ${say(floor.gun)}`); assert.ok(near(q.back, floor.back, 0.6), `${said}: the back at ${say(q.back)}, on a floor at ${say(floor.back)}`); assert.ok(q.off < floor.off + 0.002, `${said}: a hand ${q.off.toFixed(3)} off the weapon`);
  } }
});
