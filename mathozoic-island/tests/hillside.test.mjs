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
