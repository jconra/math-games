// DINO VIEW 1: THE RISE. A plant never switches on or off in view (the game's maker's standing rule): a copy drawn with a
// rise is grown up from its root by its own distance from the eye, the same sum in the plant shader, the picture's shader
// and plain JavaScript; a stand's pictures sink where they stand a few pixels tall; a field of a stand's own picture
// draws each copy with the stand's own look and leaves out a copy the stand holds.
//   nice -n 10 node --test labs/flora/tests/rise.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { RECIPE } from '../lib/recipes.js';
import { riseAt, riseVec, RISE_GLSL } from '../lib/rise.js';

// (three.js stood in for by a thing that takes any call; what is set on it is kept, so a mesh's own methods run)
async function library() {
  const src = readFileSync(fileURLToPath(new URL('../lib/flora.js', import.meta.url)), 'utf8'), lib = new URL('../lib/', import.meta.url).href;
  const dir = mkdtempSync(join(tmpdir(), 'flora-rise-')), file = join(dir, 'flora.mjs');
  const body = src.replace("import * as THREE from 'three';", 'const __any = () => new Proxy(function () {}, { get: (t, k) => (Object.prototype.hasOwnProperty.call(t, k) ? t[k] : k === Symbol.toPrimitive ? () => 0 : __any()), apply: () => __any(), construct: () => { const o = __any(); o.userData = {}; return o; } }); const THREE = __any();').replace(/from '\.\/([a-z]+\.js)\?v=\d+'/g, (_, f) => `from '${lib}${f}'`);
  writeFileSync(file, body + '\nexport const __VERT = VERT, __PIC_VERT = PIC_VERT;\n');
  try { return await import(pathToFileURL(file).href); } finally { setTimeout(() => rmSync(dir, { recursive: true, force: true }), 2000); }
}
function fakeFlora() {
  return { renderer: { getDrawingBufferSize: () => ({ x: 1600, y: 1000 }) }, uniforms: { uTint: { value: { copy() {} } }, uRise: { value: { fromArray() {}, set() {} } } }, barkDepth: 2,
    geometry(id, o) { return { id, o, userData: { plant: { height: 10, radius: 3, triangles: 600 } }, setAttribute() {}, dispose() {} }; },
    recipeOf: (id) => RECIPE[id], materialOf: () => ({}), shadowOf: () => null,
    _picture(g, far) { return { R: 6.2, views: far.views, bytes: 1, dispose() {}, material: {} }; } };
}
const camera = (x, y, z) => ({ isPerspectiveCamera: true, fov: 50, position: { x, y, z } });

test('the rise: whole near, nothing beyond its reach, smoothly between, each copy by its own distance', () => {
  const R = riseVec({ from: 20, to: 30, by: 'm' }, 0.5);
  assert.equal(riseAt(5, 1, R), 1); assert.equal(riseAt(20, 1, R), 1); assert.equal(riseAt(30, 1, R), 0); assert.equal(riseAt(80, 1, R), 0);
  let last = 1; for (let d = 20; d <= 30; d += 0.25) { const v = riseAt(d, 1, R); assert.ok(v <= last + 1e-12, 'never grows going away'); assert.ok(last - v < 0.04, 'no jump: at most 4% of its height for a quarter metre'); last = v; }
  assert.ok(Math.abs(riseAt(25, 1, R) - 0.5) < 1e-9, 'half way, half grown');
  // (by its own heights: a copy twice the size reaches twice as far, as it stands as tall on the screen from there)
  const Rh = riseVec({ from: 100, to: 200, by: 'h' }, 10);
  assert.equal(riseAt(1500, 1, Rh), 0.5); assert.equal(riseAt(3000, 2, Rh), 0.5); assert.equal(riseAt(999, 1, Rh), 1);
  assert.deepEqual(riseVec(null, 3), [0, 0, 0, 0]); assert.equal(riseAt(1e6, 1, riseVec(null, 3)), 1, 'no rise: whole at any distance, as before');
});

test('both shaders grow a copy up from its root by the same sum; a picture held or sunk right down is not drawn at all', async () => {
  const { __VERT, __PIC_VERT } = await library();
  assert.match(RISE_GLSL, /1\.0 - smoothstep\(uRise\.x, uRise\.y, m\)/, 'the shader sum is riseAt\'s');
  assert.match(RISE_GLSL, /uRise\.z > 0\.5 \? d \/ \(uRise\.w \* sc\) : d/);
  assert.match(__VERT, /uniform vec4 uRise;/); assert.match(__VERT, /wp\.xyz = base \+ \(wp\.xyz - base\) \* floraRise\(distance\(cameraPosition, base\), sc\)/, 'the whole plant from its root');
  assert.match(__VERT, /#ifndef FLORA_BAKE\n\s+if \(uRise\.y > 0\.0\)/, 'never in a bake');
  assert.match(__PIC_VERT, /float rise = uRise\.y > 0\.0 \? floraRise\(distance\(cameraPosition, base\), sc\) : 1\.0;/, 'the picture by the same distance');
  assert.match(__PIC_VERT, /wp = base \+ \(wp - base\) \* rise;/, 'the picture from the same root');
  assert.match(__PIC_VERT, /if \(aVary\.w >= 0\.999 \|\| rise <= 0\.0\) \{ gl_Position = vec4\(0\.0, 0\.0, 2\.0, 1\.0\); return; \}/, 'held or sunk: off the screen');
});

test('a stand\'s pictures sink where they stand a few pixels tall on the screen, by each copy\'s own height', async () => {
  const { Flora } = await library();
  const st = Flora.prototype.stand.call(fakeFlora(), 'oak', 20, { quality: 'normal', rise: { px: [1.5, 4] } });
  const v = st.riseNow(camera(0, 0, 0)), fpx = 1000 / (2 * Math.tan(25 * Math.PI / 180));
  assert.ok(Math.abs(v[0] - fpx / 4) < 1e-9 && Math.abs(v[1] - fpx / 1.5) < 1e-9 && v[2] === 1 && v[3] === 10, JSON.stringify(v));
  // (a 10 m tree: whole while it stands 4 px or more, nothing at 1.5 px)
  const at = (px, size = 1) => riseAt(fpx * 10 * size / px, size, v);
  assert.equal(at(4), 1); assert.equal(at(1.5), 0); assert.ok(at(2.5) > 0 && at(2.5) < 1); assert.equal(at(1.5, 2), 0, 'a bigger copy sinks at the same pixels');
  const none = Flora.prototype.stand.call(fakeFlora(), 'oak', 20, { quality: 'normal' });
  assert.deepEqual(none.riseNow(camera(0, 0, 0)), [0, 0, 0, 0], 'no rise asked for: none, as before');
});

test('a field of a stand\'s own picture gives each copy the stand\'s own look, and leaves out a copy the stand holds', async () => {
  const { Flora } = await library();
  const st = Flora.prototype.stand.call(fakeFlora(), 'oak', 20, { quality: 'normal' }), far = st.pictureField(20), vary = far.userData.vary;
  for (const [i, tint] of [[0, 0.13], [3, -0.71], [7, 0.999]]) {
    st.place(i, 10, 2, 30, 1, 1.2, tint); far.place(i, 10, 2, 30, 1, 1.2, tint);
    assert.deepEqual([...vary.slice(i * 4, i * 4 + 3)], [...st.V.slice(i * 3, i * 3 + 3)], 'the same shade and look');
    assert.equal(vary[i * 4 + 3], 0, 'drawn');
  }
  far.hold(3, true); assert.equal(vary[3 * 4 + 3], 1, 'held: not drawn here'); far.hold(3, false); assert.equal(vary[3 * 4 + 3], 0);
});
