// An animal beside the view: its body as boxes on its bones, what is seen through, where the view may stand, its head as something solid. No three.js, no page.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeSeeThrough, partsOf, through, farFrom, barOf, SEEN } from '../seethrough.js';
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], at = (x, y, z, s = 1, h = 0) => { const c = Math.cos(h) * s, n = Math.sin(h) * s; return [c, 0, -n, 0, 0, s, 0, 0, n, 0, c, 0, x, y, z, 1]; };
const attr = (rows) => ({ count: rows.length, getX: (i) => rows[i][0], getY: (i) => rows[i][1], getZ: (i) => rows[i][2], getW: (i) => rows[i][3] });
// (a made-up animal, looking along z: a body 1.2 wide and 3 long, 0.8 to 2 high, and a head before it, 0.7 wide and 1 long, 1 to 1.7 high)
function model() {
  const P = [], S = [], put = (b, [x0, x1], [y0, y1], [z0, z1]) => { for (const x of [x0, (x0 + x1) / 2, x1]) for (const y of [y0, y1]) for (const z of [z0, (z0 + z1) / 2, z1]) { P.push([x, y, z]); S.push([b, 0, 0, 0]); } }; put(0, [-0.6, 0.6], [-0.6, 0.6], [-1.5, 1.5]); put(1, [-0.35, 0.35], [-0.35, 0.35], [-0.5, 0.5]);
  const mesh = { isMesh: true, isSkinnedMesh: true, bindMatrix: { elements: I }, material: null, skeleton: { bones: [{ name: 'pelvis' }, { name: 'head' }], boneInverses: [{ elements: I }, { elements: I }] }, geometry: { attributes: { position: attr(P), skinIndex: attr(S), skinWeight: attr(P.map(() => [1, 0, 0, 0])) } } };
  return { name: 'Made', scene: { traverse(f) { f(mesh); } }, mesh };
}
class Mat { constructor() { this.isMaterial = true; this.userData = {}; this.gone = 0; } onBeforeCompile() {} customProgramCacheKey() { return ''; } clone() { const m = new Mat(); m.userData = JSON.parse(JSON.stringify(this.userData)); return m; } dispose() { this.gone++; } }
function animal(x, z, h = 0, M = model()) {
  const own = M.mesh.material || (M.mesh.material = new Mat()), mesh = { material: own, renderOrder: 0, parent: { kids: 0, add() { this.kids++; } }, clone() { return { removeFromParent: () => { mesh.parent.kids--; } }; } }, body = { isBone: true, name: 'pelvis', matrixWorld: { elements: at(x, 1.4, z, 1, h) } }, head = { isBone: true, name: 'head', matrixWorld: { elements: at(x + Math.sin(h) * 2.1, 1.35, z + Math.cos(h) * 2.1, 1, h) } };
  return { B: { M, meshes: [mesh], o: { traverse(f) { f(body); f(head); } } }, M, own, id: 1, x, y: 0, z, len: 6, bones: { body, head } };
}
const him = [0, 1.1, 0], eye = { x: 0.5, y: 1.9, z: -2.5 }, share = (T, a) => T.seen.get(a.B)?.k || 0;
test('its body is a box a bone, as wide as its skin; and its head and neck are known', () => { const L = partsOf(model()); assert.deepEqual(L.map((p) => [p.bone, p.front]), [['pelvis', false], ['head', true]]); assert.deepEqual(L[1].hi.map((v) => +v.toFixed(2)), [0.35, 0.35, 0.5]); });
test('a way through a box on a bone that is turned and larger than it was made', () => { const p = { lo: [-0.5, -0.5, -1], hi: [0.5, 0.5, 1] }, e = at(3, 0, 0, 2, Math.PI / 2), g = through(p, e, [-1, 0, 0], [9, 0, 0]); assert.ok(Math.abs(g[0] * 10 - 2) < 1e-6 && Math.abs(g[1] * 10 - 6) < 1e-6, JSON.stringify(g)); assert.equal(through(p, e, [-1, 0, 1.2], [9, 0, 1.2]), null); assert.ok(through(p, e, [-1, 0, 1.2], [9, 0, 1.2], 0.3)); assert.ok(Math.abs(farFrom(p, e, [3, 0, 2.5]) - 1.5) < 1e-6); assert.equal(farFrom(p, e, [3, 0, 0.5]), 0); });
test('one between you and the view is seen through in a quarter of a second, and comes back as softly; one beside you or before you is not', () => {
  const T = makeSeeThrough(), a = animal(0, -1.3, Math.PI / 2); T.wear(a.M); let most = 0, was = 0; for (let i = 0; i < 15; i++) { T.update(1 / 60, [a], eye, him); most = Math.max(most, share(T, a) - was); was = share(T, a); } assert.ok(was > 0.999); assert.ok(most < 0.08); const m = a.B.meshes[0].material; assert.notEqual(m, a.own, 'it wears a copy of its own'); assert.ok(m.transparent && Math.abs(m.userData.seen[0] - SEEN.left) < 1e-6); assert.equal(a.own.userData.seen[0], 1, 'the others of its kind do not'); assert.equal(a.B.meshes[0].parent.kids, 1, 'its shape alone, drawn first');
  a.x = 40; a.bones.body.matrixWorld.elements = at(40, 1.4, 0); a.bones.head.matrixWorld.elements = at(40, 1.35, 2); for (let i = 0; i < 20; i++) T.update(1 / 60, [a], eye, him); assert.equal(a.B.meshes[0].material, a.own, 'its own again'); assert.equal(m.gone, 1); assert.equal(a.B.meshes[0].parent.kids, 0); assert.equal(T.seen.size, 0);
  for (const [x, z, h] of [[0, 1.2, Math.PI / 2], [1.9, 0, 0], [-1.3, 0, 0]]) { const b = animal(x, z, h); T.wear(b.M); for (let i = 0; i < 20; i++) T.update(1 / 60, [b], eye, him); assert.equal(share(T, b), 0, `${x} ${z}`); }
});
test('its head alone between you and the view is enough; the one you ride is only seen through from inside; and through your own eyes nothing is', () => {
  const T = makeSeeThrough(), a = animal(2.35, -1.4, -Math.PI / 2); T.wear(a.M); for (let i = 0; i < 20; i++) T.update(1 / 60, [a], eye, him); assert.equal(share(T, a), 1);
  const up = { ...animal(0, -1.3, Math.PI / 2), up: true }; T.wear(up.M); for (let i = 0; i < 20; i++) T.update(1 / 60, [up], eye, him); assert.equal(share(T, up), 0); for (let i = 0; i < 20; i++) T.update(1 / 60, [up], { x: 0, y: 1.5, z: -1.3 }, him); assert.equal(share(T, up), 1);
  const b = animal(0, 1.6, Math.PI / 2); T.wear(b.M); for (let i = 0; i < 20; i++) T.update(1 / 60, [b], { x: 0, y: 1.6, z: 0 }, null); assert.equal(share(T, b), 0);
});
test('the view does not stand in one: before it, or beyond all of it; only with one close behind his back it stays where it is and sees through it', () => {
  const T = makeSeeThrough(), head = { x: 0, y: 1.6, z: 0 }, back = { x: 0, y: 0.1, z: -0.995 }; for (const [z, h] of [[-2.6, Math.PI / 2], [-4.4, 0], [-2.8, Math.PI / 2], [-1.4, Math.PI / 2]]) {
    const a = animal(0, z, h); T.update(1 / 60, [a], eye, him); const r = T.past(head, back, 2.6), p = [0, head.y + back.y * r, back.z * r]; assert.ok(r <= 2.6 && r >= SEEN.least); assert.ok(Math.min(...partsOf(a.M).map((q, i) => farFrom(q, [a.bones.body, a.bones.head][i].matrixWorld.elements, p))) > 0.25, `${z} ${h}: ${r}`); if (z === -1.4) assert.equal(r, 2.6, 'wholly between: it is seen through'); }
  const close = animal(0, -1.9, Math.PI / 2); close.bones.body.matrixWorld.elements = at(0, 1.4, -1.9, 1.4, Math.PI / 2); for (let i = 0; i < 20; i++) T.update(1 / 60, [close], { x: 0, y: 1.85, z: -2.5 }, him); assert.equal(T.past(head, back, 2.6), 2.6); assert.ok(share(T, close) > 0.999);
  const up = { ...animal(0, -2.2, 0), up: true }; T.update(1 / 60, [up], eye, him); assert.equal(T.past(head, back, 2.6), 2.6);
});
test('its head as something solid, from above: along the way it looks, as wide as it is', () => { const b = barOf(partsOf(model())[1], at(2, 1.35, 5, 2, Math.PI / 2)); assert.ok(Math.abs(b.x - 2) < 1e-6 && Math.abs(b.z - 5) < 1e-6); assert.ok(Math.abs(b.r - 0.7) < 1e-6 && Math.abs(b.half - 0.3) < 1e-6, JSON.stringify(b)); assert.ok(Math.abs(Math.abs(Math.sin(b.heading)) - 1) < 1e-6); assert.ok(Math.abs(b.from - 0.65) < 1e-6 && Math.abs(b.top - 2.05) < 1e-6); });
test('its materials learn it once, in one programme for all of them, and each copy has numbers of its own', () => {
  const M = model(); M.mesh.material = new Mat(); const T = makeSeeThrough(); T.wear(M); T.wear(M); const m = M.mesh.material, c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; assert.equal(c.customProgramCacheKey(), m.customProgramCacheKey());
  const sh = () => ({ uniforms: {}, fragmentShader: '#include <common>\nvoid main() {\n#include <opaque_fragment>\n}' }), a = sh(), b = sh(); m.onBeforeCompile(a); c.onBeforeCompile(b); assert.equal(a.fragmentShader, b.fragmentShader); assert.equal(a.fragmentShader.match(/uniform vec2 uSeen/g).length, 1); assert.equal(b.uniforms.uSeen.value, c.userData.seen); assert.notEqual(a.uniforms.uSeen.value, b.uniforms.uSeen.value);
});
