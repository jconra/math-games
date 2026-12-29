// The armour on a real body of the crew kit (src/armourfit.js), with no page: node --test mathozoic-island/tests/armourfit.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { there, ask, world } from './weaponsworld.mjs';
const skip = there ? false : 'three.js not found (set THREE_DIR): NOT checked';
let made = null; const body = async () => { if (made) return made; const W = await world({ inv: [] }), T = await import('three'), F = await ask('mathozoic-island/src/armourfit.js'), A = await F.loadArmour(), c = W.me.c, D = F.dressing(c, A); return (made = { T, F, A, c, D }); };
const pose = ({ c, D }, name, secs) => { c.play(name, { fade: 0 }); c.person.cur.time = 0; for (let i = 0; i < secs * 30; i++) { c.update(1 / 30); c.root.updateMatrixWorld(true); D.step(1 / 30); } c.root.updateMatrixWorld(true); };
// (each head there is, on the body it is for, as the helmet has it: `room`, metres between his bone or leather and the skin at each point it lies over; `teeth`, how far over the eyes his front teeth end)
const HEADS = { fieldResearcherMan: ['t1', 't2', 't6', 't8', 't10'], fieldResearcherWoman: ['t3', 't5', 't7', 't11', 'captain'] };
async function* heads() {
  const { T, F, A } = await body(), K = await ask('pi-nebula/kit/crew.js'), lib = await K.loadCrew(), v = new T.Vector3(), e = new T.Vector3();
  for (const [suit, L] of Object.entries(HEADS)) for (const head of L) {
    const c = await K.makeCrew(lib, { suit, head, hair: 'crop' }, {}), D = F.dressing(c, A), m = c.meshes.head, plain = m.geometry; c.play('Stand_Listen', { fade: 0 }); c.update(0); D.wear(['helmet']); c.root.updateMatrixWorld(true);
    const h = D.group('helmet')[0], inv = h.matrixWorld.clone().invert(), s = h.getWorldScale(new T.Vector3()).x, eyes = [].concat(c.meshes.eyes)[0], n = eyes.geometry.attributes.position.count; let y = 0; for (let i = 0; i < n; i++) y += eyes.getVertexPosition(i, e).applyMatrix4(eyes.matrixWorld).applyMatrix4(inv).y / n;
    const room = (g) => { m.geometry = g; const out = []; for (let i = 0; i < g.attributes.position.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); const r = F.roomAt(A.inside.helmet, v.x, v.y, v.z); if (r && r[1] > 0.95) out.push({ gap: (r[0] - r[2]) * s, up: (v.y - y) * s, side: Math.abs(Math.atan2(v.x, v.z)), cheek: v.z > 0.1 }); } return out; };
    yield { head, room, worn: m.geometry, plain, teeth: (0.463 - y) * s };
  }
}
test('under the helmet no hair is drawn; taken off, it is, and the head is as it was', { skip }, async () => {
  const B = await body(), { c, D } = B, hairs = [].concat(c.meshes.hair), before = c.meshes.head.geometry; assert.ok(hairs.length && hairs.every((h) => h.visible)); pose(B, 'Stand_Listen', 0.2);
  D.wear(['helmet']); assert.ok(hairs.every((h) => !h.visible)); assert.notEqual(c.meshes.head.geometry, before); D.wear([]); assert.ok(hairs.every((h) => h.visible)); assert.equal(c.meshes.head.geometry, before);
});
// (2026-12-28, the game's maker: "it looks like it might be too big". It was: three to four centimetres stood free at each temple)
test('the helmet is made for the head in it: on every one it lies close at the temples, his front teeth end just over the eyes, and no skin or ear comes through it', { skip }, async () => {
  let n = 0; for await (const { head, room, worn, plain, teeth } of heads()) {
    n++; assert.ok(teeth > 0 && teeth < 0.012, `${head}: the teeth end ${(teeth * 100).toFixed(1)} cm over the eyes`);
    const T = room(plain).filter((q) => q.up > 0 && q.up < 0.07 && q.side > 0.7 && q.side < 2.2).map((q) => q.gap).sort((a, b) => a - b), mid = T[T.length >> 1]; assert.ok(T.length > 40 && mid > 0.002 && mid < 0.024, `${head}: ${(mid * 100).toFixed(1)} cm free at the temples (${T.length})`);
    // (at the cheeks the skin lies in the padding of the flaps, which are nearly two centimetres thick)
    const out = room(worn).filter((q) => q.gap < (q.cheek ? -0.018 : 0)); assert.equal(out.length, 0, `${head}: ${out.length} points through it, the worst by ${(Math.min(...out.map((q) => q.gap)) * 1000).toFixed(1)} mm`);
  } assert.equal(n, 10);
});
test('at the nape the shirt\'s collar lies in under the helmet\'s leather, not over it', { skip }, async () => {
  const { T, F, A } = await body(), K = await ask('pi-nebula/kit/crew.js'), lib = await K.loadCrew(), v = new T.Vector3(); let was = 0; for (const [suit, head] of [['fieldResearcherMan', 't2'], ['fieldResearcherWoman', 't3'], ['researcherWoman', 't7']]) {
    const c = await K.makeCrew(lib, { suit, head, hair: 'crop' }, {}), D = F.dressing(c, A), o = [].concat(c.meshes.suit)[0], plain = o.geometry; c.play('Stand_Listen', { fade: 0 }); c.update(0); D.wear(['helmet']); c.root.updateMatrixWorld(true); const inv = D.group('helmet')[0].matrixWorld.clone().invert();
    const over = (g) => { o.geometry = g; let n = 0; for (let i = 0; i < g.attributes.position.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv); const r = F.roomAt(A.inside.helmet, v.x, v.y, v.z); if (r && r[1] > 0.95 && Math.abs(v.x) < 0.16 && v.z < -0.1 && r[2] > r[0] + 0.03) n++; } return n; }; const g = o.geometry; was += over(plain); assert.equal(over(g), 0, suit + ': the collar is over the leather');
  } assert.ok(was > 10, 'nothing was in the way: ' + was);
});
test('the kilt: walking, its plates hang; sitting, those before and beside a thigh lie along it, off it, and not one stands up', { skip }, async () => {
  const B = await body(), { T, c, D } = B, d = new T.Vector3(), t = new T.Vector3(), q = new T.Quaternion(); D.wear(['helmet', 'chest', 'bracers', 'kilt']); const downOf = (p) => d.set(0, -1, 0).applyQuaternion(p.b.getWorldQuaternion(q));
  pose(B, 'Walk', 1); for (const p of D.plates) assert.ok(downOf(p).y < -0.7, p.name + ' hangs ' + d.y);
  pose(B, 'Sit_Listen', 1.5); for (const p of D.plates) { if (p.back) continue; const s = 'LR'[p.leg], leg = (s) => c.bones['LowerLeg' + s].getWorldPosition(new T.Vector3()).sub(c.bones['UpperLeg' + s].getWorldPosition(new T.Vector3())).normalize(); if (p.lap) t.copy(leg('L')).add(leg('R')).normalize(); else t.copy(leg(s)); assert.ok(downOf(p).dot(t) > 0.9, p.name + ' lies ' + d.dot(t)); assert.ok(d.y < 0.35, p.name + ' stands up ' + d.y); }
  D.wear([]);
});
// (2026-12-27: bent over the incubator on straight legs, the plates behind went in under you as if you sat, and your trousers showed)
test('bent over something, legs straight, the plates behind stay on the seat', { skip }, async () => {
  const B = await body(), { T, c, D } = B, q = new T.Quaternion(), hips = c.bones.Hips, d = new T.Vector3(); D.wear(['kilt']); c.play('Stand_Listen', { fade: 0 }); c.update(1 / 30); const at = hips.quaternion.clone(), legs = ['L', 'R'].map((s) => c.bones['UpperLeg' + s]), was = legs.map((b) => b.getWorldQuaternion(new T.Quaternion()));
  for (const lean of [0.4, 0.8, 1.1]) { hips.quaternion.copy(at); c.root.updateMatrixWorld(true); hips.quaternion.multiply(q.setFromAxisAngle(d.set(1, 0, 0).applyQuaternion(hips.getWorldQuaternion(new T.Quaternion()).invert()), lean)); c.root.updateMatrixWorld(true); legs.forEach((b, i) => { b.parent.getWorldQuaternion(q).invert(); b.quaternion.copy(q.multiply(was[i])); }); c.root.updateMatrixWorld(true); for (let i = 0; i < 45; i++) D.step(1 / 30);
    for (const p of D.plates) if (p.back) assert.ok(p.a > -0.1, `${p.name} at ${lean}: turned in by ${p.a.toFixed(2)}`); }
  pose(B, 'Sit_Listen', 1.5); for (const p of D.plates) if (p.back) assert.ok(p.a < -0.9, `sat down ${p.name} is under you: ${p.a.toFixed(2)}`); D.wear([]);
});
test('got ready a slice at a time it is the same as at once, and nothing is left to do when it is put on', { skip }, async () => { const { D } = await body(); let n = 0; for (const _ of D.readying(['helmet', 'chest', 'bracers', 'kilt'])) n++; assert.ok(n > 3); const t = performance.now(); D.wear(['helmet', 'chest', 'bracers', 'kilt']); assert.ok(performance.now() - t < 60); assert.equal(D.on.size, 4); D.wear([]); assert.equal(D.on.size, 0); });
// (bodies of their own, without the sway of moves.js: that is random, and one run of it says nothing. As it was, over 0.1 and kick 3: 0.087 and 0.117)
test('running, the plates lie on a lifted thigh: they do not fly off past it', { skip }, async () => {
  const { T, F, A } = await body(), K = await ask('pi-nebula/kit/crew.js'), R = await ask('mathozoic-island/src/cast.js'), lib = await K.loadCrew(), d = new T.Vector3(), t = new T.Vector3(), q = new T.Quaternion(), ang = (y) => Math.acos(Math.max(-1, Math.min(1, -y)));
  for (const [who, most] of [['sam', 0.05], ['s3', 0.085]]) { const c = await K.makeCrew(lib, R.recipeOf(who)); c.play('Stand_Listen', { fade: 0 }); c.update(0); c.root.updateMatrixWorld(true); const D = F.dressing(c, A); D.wear(['kilt']); c.play('Run', { fade: 0 }); c.person.cur.time = 0; let past = -9, lifted = 0;
    for (let i = 0; i < 180; i++) { c.update(1 / 60); c.root.updateMatrixWorld(true); D.step(1 / 60); c.root.updateMatrixWorld(true); if (i < 60) continue; const thigh = Math.max(...['L', 'R'].map((s) => ang(c.bones['LowerLeg' + s].getWorldPosition(d).sub(c.bones['UpperLeg' + s].getWorldPosition(t)).normalize().y))); lifted = Math.max(lifted, thigh); for (const p of D.plates) if (!p.back) past = Math.max(past, ang(d.set(0, -1, 0).applyQuaternion(p.b.getWorldQuaternion(q)).y) - thigh); }
    assert.ok(lifted > 0.9, who + ' lifts no thigh: ' + lifted); assert.ok(past < most, who + ': a plate goes past the thigh by ' + past); D.wear([]); }
});
test('a lab coat is tucked up under the kilt: nothing of its skirt is left below the belt, the trousers stay as they are; field clothes have no skirt and keep every point', { skip }, async () => {
  const { T, F, A } = await body(), K = await ask('pi-nebula/kit/crew.js'), R = await ask('mathozoic-island/src/cast.js'), lib = await K.loadCrew();
  for (const [who, coat] of [['s3', true], ['s4', true], ['mara', false]]) { const c = await K.makeCrew(lib, R.recipeOf(who)); c.play('Stand_Listen', { fade: 0 }); c.update(0); c.root.updateMatrixWorld(true); const o = [].concat(c.meshes.suit)[0], a = o.geometry.attributes.position, D = F.dressing(c, A); D.wear(['kilt']); const b = o.geometry.attributes.position; assert.notEqual(a, b); assert.equal(a.count, b.count);
    let moved = 0, feet = 0; for (let i = 0; i < a.count; i++) { const dy = b.getY(i) - a.getY(i); if (dy > 0.06) { moved++; assert.ok(b.getY(i) > 0, who + ': a point only came up to ' + b.getY(i)); } if (a.getY(i) < -0.4 && Math.abs(dy) > 1e-6) feet++; }
    assert.equal(feet, 0, who + ': the trousers moved'); assert.ok(coat ? moved > 60 : moved === 0, who + ': ' + moved + ' points tucked up'); D.wear([]); assert.equal(o.geometry.attributes.position, a); }
});
test('your own arms: cut once and not again as a piece goes on or off, their sleeves drawn in under the bracers alone, the bracers on them and off them', { skip }, async () => {
  const { A, F } = await body(), K = await ask('pi-nebula/kit/crew.js'), R = await ask('mathozoic-island/src/cast.js'), { makeArms } = await ask('mathozoic-island/src/arms.js'), lib = await K.loadCrew(), c = await K.makeCrew(lib, R.recipeOf('sam')); c.play('Stand_Listen', { fade: 0 }); c.update(0); c.root.updateMatrixWorld(true);
  const suit = [].concat(c.meshes.suit)[0], bare = suit.geometry, arms = makeArms(c), D = F.dressing(c, A); arms.make(); const meshes = arms.list.map((e) => e.q), cut = meshes.map((q) => q.geometry.index), sleeve = arms.list.find((e) => e.of === suit).q, put = (L) => { D.wear(L); const g = suit.geometry; D.sleeves(() => arms.again()); assert.equal(suit.geometry, g, 'the clothes were not put back'); };
  put(['chest', 'kilt']); assert.equal(sleeve.geometry.attributes.position, bare.attributes.position, 'the chest plate reaches into the sleeve'); assert.equal(arms.list.length, meshes.length);
  put(['helmet', 'chest', 'bracers', 'kilt']); assert.notEqual(sleeve.geometry.attributes.position, bare.attributes.position); assert.ok(arms.list.length > meshes.length, 'no bracers on them'); assert.ok(meshes.every((q, i) => q.parent && q.geometry.index === cut[i]), 'cut again');
  put([]); assert.equal(sleeve.geometry.attributes.position, bare.attributes.position); assert.deepEqual(arms.list.map((e) => e.q), meshes);
});
test('sat in the canoe, a wall on both sides, no plate reaches as far as the rim; on a chair they lie beside the thigh as before; and the canoe says so', { skip }, async () => {
  const { T, F, A } = await body(), K = await ask('pi-nebula/kit/crew.js'), R = await ask('mathozoic-island/src/cast.js'), { HULL, rimAt } = await ask('mathozoic-island/src/canoesum.js'), lib = await K.loadCrew(), v = new T.Vector3(), h = new T.Vector3(), rim = rimAt(HULL.bench[0])[0];
  for (const who of ['sam', 's4']) { const c = await K.makeCrew(lib, R.recipeOf(who)), D = F.dressing(c, A); D.wear(['kilt']); const reach = (walls) => { c.walls = walls; c.play('Sit_Listen', { fade: 0 }); c.person.cur.time = 0; for (let i = 0; i < 45; i++) { c.update(1 / 30); c.root.updateMatrixWorld(true); D.step(1 / 30); } c.root.updateMatrixWorld(true); c.bones.Hips.getWorldPosition(h); let out = 0; const m = D.group('kilt')[0]; for (let i = 0; i < m.geometry.attributes.position.count; i++) { m.getVertexPosition(i, v); out = Math.max(out, Math.abs(v.applyMatrix4(m.matrixWorld).x - h.x)); } return out; };
    const open = reach(0), walled = reach(1); assert.ok(open > rim, `${who}: nothing was in the way, ${open}`); assert.ok(walled < rim - 0.03, `${who}: ${walled} of ${rim}`); D.wear([]); }
  const src = readFileSync(new URL('../src/canoe.js', import.meta.url), 'utf8'); assert.match(src, /P\.c\.walls = clamp\(take \* 3\)/); assert.match(src, /undo = \(P\) => \{ P\.c\.walls = 0;/);
});
