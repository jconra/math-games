// The walls' voxels worked out in a worker (voxelwork.js) against the kit's own (pi-nebula/kit/bake.js Voxels, read out of its file: it asks for three.js by name). No page.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { marked, floored, floorsFrom } from '../voxelwork.js?v=1';
const src = readFileSync(new URL('../../../pi-nebula/kit/bake.js', import.meta.url), 'utf8'), from = src.indexOf('const BS = 8'), to = src.indexOf('// the voxels for a set of occluders');
const V3 = class { constructor(x, y, z) { Object.assign(this, { x, y, z }); } clone() { return new V3(this.x, this.y, this.z); } addScalar(s) { this.x += s; this.y += s; this.z += s; return this; } subScalar(s) { return this.addScalar(-s); } sub(o) { this.x -= o.x; this.y -= o.y; this.z -= o.z; return this; } };
const Voxels = new Function(src.slice(from, to).replace('export class', 'class') + '\nreturn Voxels;')();
test('every voxel in its place, as the kit marks them, with a list of corners and without', () => {
  let s = 5; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }, tri = (n, big) => Float32Array.from({ length: n * 9 }, (_, i) => (i % 9 < 3 ? 0 : (rnd() - 0.5) * big) + Math.sin(Math.floor(i / 9) * 1.7 + i % 3) * 6);
  const lists = [{ p: tri(300, 1.5), ix: null }, { p: tri(200, 3), ix: Uint16Array.from({ length: 900 }, () => Math.floor(rnd() * 600)) }, { p: tri(4, 30), ix: null }];
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const { p } of lists) for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); }
  const V = new Voxels({ min: new V3(...lo), max: new V3(...hi) }, 0.1), W = new Voxels({ min: new V3(...lo), max: new V3(...hi) }, 0.1); for (const { p, ix } of lists) V.addGeometry({ attributes: { position: { array: p } }, index: ix && { array: ix } });
  const out = marked({ size: 0.1, min: [W.min.x, W.min.y, W.min.z], n: [W.nx, W.ny, W.nz], lists }); assert.equal(out.used, V.used); assert.ok(V.used > 256, 'more than the first pool holds: ' + V.used); assert.deepEqual(out.brick, V.brick); assert.deepEqual(out.pool, V.pool);
});
test('every floor answered as the walls\' own floors answer (pi-nebula/src/walls.js floorSteps)', () => {
  const w = readFileSync(new URL('../../../pi-nebula/src/walls.js', import.meta.url), 'utf8'), a = w.indexOf('function* floorSteps'), b = w.indexOf('return { at, tris: tri.length / 9 };', a), FC = +/const FC = ([\d.]+)/.exec(w)[1], steps = new Function('FC', w.slice(a, b) + 'return { at, tris: tri.length / 9 }; } return floorSteps;')(FC); assert.equal(FC, 0.5);
  let s = 9; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }, P = new Float32Array(9 * 1500), ix = Uint16Array.from({ length: 900 }, () => Math.floor(rnd() * 4500)); for (let t = 0; t < 1500; t++) { const x = rnd() * 20 - 10, y = Math.floor(rnd() * 4), z = rnd() * 20 - 10; for (let c = 0; c < 3; c++) P.set([x + rnd() * 5, y + rnd() * 0.4, z + rnd() * 5], t * 9 + c * 3); }
  const it = steps([{ attributes: { position: { array: P } }, index: null }, { attributes: { position: { array: P } }, index: { array: ix } }]); let r; while (!(r = it.next()).done); const F = r.value, out = floorsFrom(floored([{ p: P, ix: null }, { p: P, ix }])); assert.equal(out.tris, F.tris); assert.ok(F.tris > 400, F.tris + ' face up');
  let hit = 0; for (let i = 0; i < 4000; i++) { const q = [rnd() * 26 - 13, rnd() * 26 - 13, rnd() * 5, rnd() * 3], v = F.at(...q); if (v != null) hit++; assert.equal(out.at(...q), v); assert.equal(out.at(q[0], q[1]), F.at(q[0], q[1])); } assert.ok(hit > 300, hit + ' asked where there is a floor');
});
