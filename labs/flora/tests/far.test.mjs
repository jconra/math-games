// FLORA FAR: a far-away tree is a picture of the very tree drawn near, not a tree grown again with fewer pieces.
// The stand is run here with a stand-in for three.js (no screen): which forms it grows, what its picture is baked from,
// and which step each copy is put in by its distance.
//   nice -n 10 node --test labs/flora/tests/far.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { RECIPE } from '../lib/recipes.js';

async function library() {
  const src = readFileSync(fileURLToPath(new URL('../lib/flora.js', import.meta.url)), 'utf8'), lib = new URL('../lib/', import.meta.url).href;
  const dir = mkdtempSync(join(tmpdir(), 'flora-far-')), file = join(dir, 'flora.mjs');
  const body = src.replace("import * as THREE from 'three';", 'const __any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : __any()), apply: () => __any(), construct: () => __any() }); const THREE = __any();').replace(/from '\.\/([a-z]+\.js)\?v=\d+'/g, (_, f) => `from '${lib}${f}'`);
  writeFileSync(file, body + '\nexport const __PIC_FRAG = PIC_FRAG, __PIC_VERT = PIC_VERT, __FRAG = FRAG;\n');
  try { return await import(pathToFileURL(file).href); } finally { setTimeout(() => rmSync(dir, { recursive: true, force: true }), 2000); }
}
// a Flora that only notes what it is asked for
function fakeFlora() {
  const grown = [], baked = [], old = [];
  return { grown, baked, old, renderer: { getDrawingBufferSize: (v) => ({ x: 1600, y: 1000 }) }, uniforms: { uTint: { value: { copy() {} } } }, barkDepth: 2,
    geometry(id, o) { const g = { id, o, userData: { plant: { height: 10, radius: 3, triangles: o.quality === 'map' ? 100 : o.quality === 'potato' ? 600 : 2500 } }, setAttribute() {}, dispose() {} }; grown.push(g); return g; },
    recipeOf: (id) => RECIPE[id], materialOf: () => ({}), shadowOf: () => null,
    _picture(g, far) { baked.push({ g, far }); return { R: 6.2, views: far.views, bytes: 1, dispose() {}, material: {} }; },
    _imposter(g) { old.push(g); return { bytes: 1, dispose() {}, material: {} }; } };
}
const camera = (x, y, z) => ({ isPerspectiveCamera: true, fov: 50, position: { x, y, z } });

test('a stand grows only the form drawn near, and bakes its picture from that very form', async () => {
  const { Flora } = await library();
  for (const quality of ['map', 'potato', 'normal', 'gaming']) {
    const f = fakeFlora(), st = Flora.prototype.stand.call(f, 'oak', 50, { quality, seed: 4 });
    assert.equal(f.grown.length, 1, quality + ': one form grown (no second, simpler one)');
    assert.equal(f.grown[0].o.quality, quality);
    assert.equal(f.baked.length, 1); assert.equal(f.baked[0].g, f.grown[0], quality + ': the picture is of the near form itself');
    assert.equal(f.old.length, 0, 'the old card is not made');
    assert.equal(st.simple, null);
  }
});

test('the picture never comes from the Map form unless the Map form is the one drawn near', async () => {
  const { Flora } = await library(), f = fakeFlora();
  Flora.prototype.stand.call(f, 'willow', 10, { quality: 'potato', far: 'potato' });
  assert.ok(f.grown.every((g) => g.o.quality === 'potato'));
});

test('no copy is drawn in a re-grown middle form by default: near ones whole, far ones their picture, the farthest gone', async () => {
  const { Flora } = await library(), f = fakeFlora(), n = 200, st = Flora.prototype.stand.call(f, 'oak', n, { quality: 'normal' });
  for (let i = 0; i < n; i++) st.place(i, 3 + i * 3, 0, 0, 0, 1, 0.5);          // (3 m to 600 m: 0.3 to 60 heights)
  st.placed(); st.update(camera(0, 1.7, 0));
  const s = st.stats, [s1, , s3] = st.stepsFor(camera(0, 1.7, 0));
  assert.equal(s.simple, 0);
  assert.ok(s.whole > 0 && s.standIn > 0 && s.gone > 0, JSON.stringify(s));
  assert.equal(s.whole + s.standIn - s.gone <= n + 30, true);          // (inside a hand-over band a copy is in both)
  assert.ok(s1 > 2 && s1 < s3, 'the picture takes over between 2 heights and where nothing is drawn: ' + s1.toFixed(1));
  assert.equal(s.triangles, s.whole * 2500 + s.standIn * 8, 'whole trees and eight-triangle cards only');
});

test('the picture takes over where the tree is so many pixels tall: a taller screen keeps whole trees further out', async () => {
  const { Flora } = await library(), f = fakeFlora(), st = Flora.prototype.stand.call(f, 'oak', 1, { quality: 'normal' });
  const a = st.stepsFor(camera(0, 0, 0))[0]; f.renderer.getDrawingBufferSize = () => ({ x: 800, y: 500 }); const b = st.stepsFor(camera(0, 0, 0))[0];
  assert.ok(Math.abs(a / b - 2) < 1e-9, 'half the screen height, half the distance');
  const px = 1000 / (2 * Math.tan(25 * Math.PI / 180)) / a; assert.ok(Math.abs(px - st.handPx) < 1e-6);
});

test('the way before is still there when asked: a middle step grown again, and the old card', async () => {
  const { Flora } = await library(), f = fakeFlora(), n = 200, st = Flora.prototype.stand.call(f, 'oak', n, { quality: 'normal', simple: 'potato', far: 'old' });
  assert.deepEqual(f.grown.map((g) => g.o.quality), ['normal', 'potato']); assert.equal(f.old.length, 1); assert.equal(f.baked.length, 0);
  for (let i = 0; i < n; i++) st.place(i, 3 + i * 3, 0, 0, 0, 1, 0.5);
  st.placed(); st.update(camera(0, 1.7, 0));
  assert.ok(st.stats.simple > 0); assert.deepEqual(st.steps, [4.5, 11, 30]);
});

test('a stand passes the plant\'s growth and bloom on, so its picture shows them', async () => {
  const { Flora } = await library(), f = fakeFlora();
  Flora.prototype.stand.call(f, 'oak', 1, { quality: 'normal', growth: 0.4, bloom: 1.5, shadow: false, gone: 20 });
  assert.equal(f.grown[0].o.growth, 0.4); assert.equal(f.grown[0].o.bloom, 1.5); assert.equal(f.grown[0].o.shadow, undefined);
});

test('the picture is lit by the library\'s own sums, sways in the one wind, and the bake writes the four pictures', async () => {
  const { __PIC_FRAG, __PIC_VERT, __FRAG, FAR } = await library();
  for (const [pic, own] of [['(ndl + 0.3) / 1.3', '(ndl + 0.3) / 1.3'], ['smoothstep(-0.75, 0.25, ndl)', 'smoothstep(-0.75, 0.25, dot(Nc, uSunDir))'], ['(ao * 0.7 + 0.3)', '(ao * 0.7 + 0.3)'], ['vec3(1.5, 1.2, 0.42)', 'vec3(1.5, 1.2, 0.42)'], ['pow(toSun, 5.0)', 'pow(toSun, 5.0)']]) { assert.ok(__PIC_FRAG.includes(pic), pic); assert.ok(__FRAG.includes(own), 'the tree\'s own: ' + own); }
  assert.ok(__PIC_VERT.includes('floraWind(base.xz)'), 'the same wind at the copy\'s foot');
  for (const m of [3, 4, 5, 6]) assert.ok(__FRAG.includes('FLORA_BAKE == ' + m), 'bake mode ' + m);
  for (const q of ['potato', 'normal', 'gaming']) { assert.ok(FAR[q].views >= 12, q + ': at least 12 x 12 views'); assert.ok(FAR[q].px > 0, q + ': a hand-over size'); }
});
