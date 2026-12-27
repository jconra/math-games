// The armour on a real body of the crew kit (src/armourfit.js), with no page: node --test mathozoic-island/tests/armourfit.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { there, ask, world } from './weaponsworld.mjs';
const skip = there ? false : 'three.js not found (set THREE_DIR): NOT checked';
let made = null; const body = async () => { if (made) return made; const W = await world({ inv: [] }), T = await import('three'), F = await ask('mathozoic-island/src/armourfit.js'), A = await F.loadArmour(), c = W.me.c, D = F.dressing(c, A); return (made = { T, F, A, c, D }); };
const pose = ({ c, D }, name, secs) => { c.play(name, { fade: 0 }); c.person.cur.time = 0; for (let i = 0; i < secs * 30; i++) { c.update(1 / 30); c.root.updateMatrixWorld(true); D.step(1 / 30); } c.root.updateMatrixWorld(true); };
// (where the skin of the nape is, in the helmet's own measure: how far back it goes, between a hand's breadth over the collar and the ear)
const nape = ({ T, c, D }) => { const m = D.group('helmet')[0], inv = m.matrixWorld.clone().invert(), o = c.meshes.head, v = new T.Vector3(); let back = 9; for (let i = 0; i < o.geometry.attributes.position.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.y > 0.15 && v.y < 0.24 && Math.abs(v.x) < 0.15) back = Math.min(back, v.z); } return back; };

test('under the helmet no hair is drawn, and the neck keeps inside the leather at the nape; taken off, both are as they were', { skip }, async () => {
  const B = await body(), { c, D } = B, hairs = [].concat(c.meshes.hair), before = c.meshes.head.geometry; assert.ok(hairs.length && hairs.every((h) => h.visible)); pose(B, 'Stand_Listen', 0.2);
  D.wear(['helmet']); c.root.updateMatrixWorld(true); assert.ok(hairs.every((h) => !h.visible)); assert.notEqual(c.meshes.head.geometry, before); assert.ok(nape(B) > -0.262, 'the skin is as far back as ' + nape(B)); const g = c.meshes.head.geometry; c.meshes.head.geometry = before; assert.ok(nape(B) < -0.262, 'nothing was in the way: ' + nape(B)); c.meshes.head.geometry = g;
  D.wear([]); assert.ok(hairs.every((h) => h.visible)); assert.equal(c.meshes.head.geometry, before);
});
test('the kilt: walking, its plates hang; sitting, those before and beside a thigh lie along it, off it, and not one stands up', { skip }, async () => {
  const B = await body(), { T, c, D } = B, d = new T.Vector3(), t = new T.Vector3(), q = new T.Quaternion(); D.wear(['helmet', 'chest', 'bracers', 'kilt']); const downOf = (p) => d.set(0, -1, 0).applyQuaternion(p.b.getWorldQuaternion(q));
  pose(B, 'Walk', 1); for (const p of D.plates) assert.ok(downOf(p).y < -0.7, p.name + ' hangs ' + d.y);
  pose(B, 'Sit_Listen', 1.5); for (const p of D.plates) { if (p.back) continue; const s = 'LR'[p.leg], leg = (s) => c.bones['LowerLeg' + s].getWorldPosition(new T.Vector3()).sub(c.bones['UpperLeg' + s].getWorldPosition(new T.Vector3())).normalize(); if (p.lap) t.copy(leg('L')).add(leg('R')).normalize(); else t.copy(leg(s)); assert.ok(downOf(p).dot(t) > 0.9, p.name + ' lies ' + d.dot(t)); assert.ok(d.y < 0.35, p.name + ' stands up ' + d.y); }
  D.wear([]);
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
