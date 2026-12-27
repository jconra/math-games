// AN ANIMAL SET DOWN SOMEWHERE ELSE AT ONCE (keepclear.js): it hung in the air there, on the lean and the height of where it had been, and sank for half a second. three.js by a small stand-in.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module';
const STUB = `export class Quaternion { constructor(x = 0, y = 0, z = 0, w = 1) { this.set(x, y, z, w); } set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } setFromRotationMatrix() { return this.set(0, 0, 0, 1); } invert() { return this; } }
// (no bone of this animal is turned as it was made: a matrix is only a way moved)
export class Matrix4 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } copy(m) { this.x = m.x; this.y = m.y; this.z = m.z; return this; } invert() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; } multiplyMatrices(a, b) { this.x = a.x + b.x; this.y = a.y + b.y; this.z = a.z + b.z; return this; } }
export class Vector3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } applyMatrix4(m) { this.x += m.x; this.y += m.y; this.z += m.z; return this; } setFromMatrixPosition(m) { this.x = m.x; this.y = m.y; this.z = m.z; return this; } fromBufferAttribute(a, i) { [this.x, this.y, this.z] = a.at[i]; return this; } applyQuaternion() { return this; } toArray() { return [this.x, this.y, this.z]; } }
export class Box3 {}`;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify('data:text/javascript,' + encodeURIComponent(STUB))}, format: 'module', shortCircuit: true } : n(s, c); }`));
const { Matrix4, Quaternion } = await import('three'), { makeStance } = await import('../keepclear.js');

// a heavy one on four legs, 12 m from nose to tail, its bones standing as they were made
const BONES = { pelvis: [0, 2.6, -1.5], LH_thigh: [0.7, 2.4, -1.5], RH_thigh: [-0.7, 2.4, -1.5], LH_toes: [0.7, 0, -1.5], RH_toes: [-0.7, 0, -1.5], LF_toes: [0.7, 0, 1.7], RF_toes: [-0.7, 0, 1.7], neck_1: [0, 2.8, 2.4], neck_2: [0, 2.9, 3.4], head: [0, 3, 4.4], tail_1: [0, 2.4, -2.6], tail_2: [0, 1.8, -4.4], tail_3: [0, 1.3, -6.2] }, FEET = Object.entries(BONES).filter(([n]) => /toes/.test(n)).map(([, p]) => p);
function animal() {
  const names = Object.keys(BONES), all = (o, f) => { f(o); for (const k of o.kids || []) all(k, f); }, node = (n, p) => ({ name: n, isBone: true, kids: [], position: { x: p[0], y: p[1], z: p[2], length: () => Math.hypot(...p) }, quaternion: new Quaternion(), matrixWorld: new Matrix4(...BONES[n]) });
  const o = { isBone: false, kids: [], position: { set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, quaternion: new Quaternion(), matrixWorld: new Matrix4(), updateMatrixWorld() {} }; o.traverse = (f) => all(o, f);
  // (about the way up, then along, then across, as three.js turns 'YXZ')
  o.rotation = { set(x, y, z) { Object.assign(this, { x, y, z }); const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2); o.quaternion.set(d * b * c + a * e * f, a * e * c - d * b * f, a * b * f - d * e * c, a * b * c + d * e * f); } };
  const by = {}; for (const n of names) { const up = by[{ neck_2: 'neck_1', head: 'neck_2', tail_2: 'tail_1', tail_3: 'tail_2' }[n] || (n === 'pelvis' ? '' : 'pelvis')], p = BONES[n], q = up ? BONES[up.name] : [0, 0, 0]; by[n] = node(n, p.map((v, i) => v - q[i])); by[n].parent = up || o; (up || o).kids.push(by[n]); }
  const skin = [['head', [0, 2.7, 5]], ['tail_3', [0, 1.2, -7]]], one = { getComponent: (i, k) => (k ? 0 : 1) }; o.kids.push({ isSkinnedMesh: true, bindMatrix: new Matrix4(), skeleton: { bones: names.map((n) => by[n]), boneInverses: names.map((n) => new Matrix4(...BONES[n]).invert()) }, geometry: { attributes: { position: { count: skin.length, at: skin.map((s) => s[1]) }, skinIndex: { getComponent: (i, k) => (k ? 0 : names.indexOf(skin[i][0])) }, skinWeight: one } } });
  return { o, s: 1, pose() {}, M: { scene: o, box: { min: { x: -1.2, y: 0, z: -7 }, max: { x: 1.2, y: 3.4, z: 5 } }, clips: {} } };
}
// hills with nothing level: up to 20 degrees along and across. The ground as it is drawn (`drawn`) is coarser far from the eye, and lies up to some metres off the land's own height there
const ground = (x, z) => 5 * Math.sin(x / 17) + 4 * Math.cos(z / 13 + 1), stance = (drawn = ground) => makeStance({ L: { heightAt: ground, n: 4, cell: 100, world: 400, water: new Float32Array(16).fill(NaN), sea: -99 }, ground: drawn, bed: drawn });
const over = (B) => FEET.map(([x, y, z]) => { const { x: a, y: b, z: c, w } = B.o.quaternion, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x), p = [x + w * tx + b * tz - c * ty + B.o.position.x, y + w * ty + c * tx - a * tz + B.o.position.y, z + w * tz + a * ty - b * tx + B.o.position.z]; return p[1] - ground(p[0], p[2]); });
const at = (x, z, v = 0) => ({ id: 7, x, y: ground(x, z), z, v }), stands = (B) => [B.o.position.y, B.o.rotation.x, B.o.rotation.z];

test('set down 40 m off across the hills, its feet are on the ground there in the first picture, as if it had always stood there', () => {
  for (const off of [0, 2, -2]) for (const [x0, z0, dx, dz] of [[0, 0, 40, 0], [10, -20, -28, 28], [55, 8, 0, -40], [-30, 30, 24, 32]]) {
    const drawn = (x, z) => ground(x, z) + (Math.hypot(x - x0 - dx, z - z0 - dz) > 20 ? off : 0), S = stance(drawn), B = animal(); let t = 0; for (; t < 3; t += 1 / 60) S.hold(B, at(x0, z0), 0.6, null, t); const was = stands(B);
    S.hold(B, at(x0 + dx, z0 + dz), 0.6, null, t); const N = animal(); stance(drawn).hold(N, at(x0 + dx, z0 + dz), 0.6, null, t);
    assert.ok(Math.max(...over(B).map(Math.abs)) < 0.35, 'its feet over the ground: ' + over(B).map((v) => v.toFixed(2)).join(' ')); stands(B).forEach((v, i) => assert.ok(Math.abs(v - stands(N)[i]) < 1e-9, `${v} for ${stands(N)[i]}`)); assert.ok(Math.abs(stands(B)[1] - was[1]) + Math.abs(stands(B)[2] - was[2]) > 0.05, 'the ground there does slope another way');
  }
});
test('walking and running it eases as before: no jump from one picture to the next, at a fast frame rate and at a slow one', () => {
  for (const fps of [120, 60, 20, 8]) for (const v of [1.5, 6, 14]) { const S = stance(), B = animal(); let was = null, most = 0; for (let i = 0; i < 6 * fps; i++) { const t = i / fps; S.hold(B, at(-20 + v * t, 5, v), Math.PI / 2, null, t); const [, a, b] = stands(B); if (was) most = Math.max(most, Math.abs(a - was[0]), Math.abs(b - was[1])); was = [a, b]; assert.equal(S.of(B).first, false); } assert.ok(most < 0.9 * v / 17 / fps * 3 + 0.01, `${fps} pictures a second, ${v} m/s: ${most}`); }
});
