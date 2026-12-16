// FLORA BARK 2: moss and lichen on bark (lib/moss.js, drawn by the plant shader) and the oak's own finer bark strip
// (paint.js paintBarkFine). The shader's sums are mirrored in plain JS (mossAt) so the rules can be checked here:
// moss gathers low, on the upper side and first in the furrows; a dry kind gets none; zero is none at all; and a kind
// with no moss and no fine strip is drawn by the library's shared material, exactly as before.
//   nice -n 10 node --test labs/flora/tests/moss.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { RECIPE, RECIPES } from '../lib/recipes.js';
import { kindMoss, mossAmounts, mossAt, MOSS_START, MOSS_GLSL, MOSS_BODY } from '../lib/moss.js';
import { paintBarkFine, barkStrips, bakeDepth } from '../lib/paint.js';
import { BARK_FINE, BARK, barkIndex } from '../lib/cells.js';

test('a dry kind gets none, a flower stalk none, the oak and the tree fern some, a birch a little', () => {
  for (const r of RECIPES.filter((q) => q.family === 'Desert')) assert.deepEqual(kindMoss(r), [0, 0], r.id);
  for (const id of ['daisy', 'tulip', 'tuftTall', 'sunflower', 'wheat']) if (RECIPE[id]) assert.deepEqual(kindMoss(RECIPE[id]), [0, 0], id);
  assert.ok(kindMoss(RECIPE.oak)[0] > 0.2 && kindMoss(RECIPE.treeFern)[0] > kindMoss(RECIPE.oak)[0]);
  assert.ok(kindMoss(RECIPE.birch)[0] > 0 && kindMoss(RECIPE.birch)[0] < kindMoss(RECIPE.oak)[0] / 2);
  assert.ok(kindMoss(RECIPE.liveOak)[0] > kindMoss(RECIPE.oak)[0]);
  for (const id of Object.keys(RECIPE)) { const [m, l] = kindMoss(RECIPE[id]); assert.ok(m >= 0 && m <= 1 && l >= 0 && l <= 1, id); }
});

test('the amounts: dry none, damper more, a kind with none stays none however damp, the switch off is none, young less', () => {
  assert.deepEqual(mossAmounts(RECIPE.oak, { ...MOSS_START, on: false }).slice(0, 2), [0, 0]);
  assert.equal(mossAmounts(RECIPE.oak, { ...MOSS_START, damp: 0 })[0], 0);
  const a1 = mossAmounts(RECIPE.oak, { damp: 1 }), a2 = mossAmounts(RECIPE.oak, { damp: 2 }), a3 = mossAmounts(RECIPE.oak, { damp: 3 });
  assert.ok(a1[0] < a2[0] && a2[0] < a3[0] && a3[0] <= 1, 'moss grows with the damp');
  assert.ok(a1[2] < a3[2], 'and climbs higher');
  assert.deepEqual(mossAmounts(RECIPE.saguaro, { damp: 3, moss: 2, lichen: 2 }), [0, 0, 0]);
  assert.equal(mossAmounts(RECIPE.oak, { moss: 0 })[0], 0); assert.equal(mossAmounts(RECIPE.oak, { lichen: 0 })[1], 0);
  assert.ok(mossAmounts(RECIPE.oak, {}, 0.2)[1] < mossAmounts(RECIPE.oak, {}, 1)[1] * 0.6, 'a young tree has far less lichen');
});

test('moss gathers low, on the upper side, on the shady side and first in the furrows', () => {
  const A = mossAmounts(RECIPE.oak, { damp: 2 }), at = (o) => mossAt({ low: 1.5, up: 0, shade: 0, height: 0.5, ...o }, A);
  assert.ok(at({ low: 0.1 }) > at({ low: 3 }) + 0.3, 'low on the trunk');
  assert.ok(at({ up: 0.95, low: 4 }) > at({ up: 0, low: 4 }) + 0.3, 'on the upper side of a limb');
  assert.ok(at({ shade: 1, low: 0.6 }) > at({ shade: -1, low: 0.6 }), 'on the shady side');
  assert.equal(mossAt({ low: 0.1, up: -0.9, shade: 1, height: 0 }, A), 0, 'never under a limb');
  // first in the furrows: at an amount where it has only begun, a furrow's floor has it and a ridge's back not yet
  let first = null;
  for (let low = 0; low < 3 && !first; low += 0.02) { const fur = mossAt({ low, up: 0, shade: 1, height: 0.05 }, A), ridge = mossAt({ low, up: 0, shade: 1, height: 0.95 }, A); if (fur > 0.5 && ridge < fur - 0.4) first = [low, fur, ridge]; }
  assert.ok(first, 'somewhere up the trunk the furrows have moss and the ridges not yet');
  for (let low = 0; low < 3; low += 0.05) assert.ok(mossAt({ low, up: 0, shade: 1, height: 0.05 }, A) >= mossAt({ low, up: 0, shade: 1, height: 0.95 }, A) - 1e-9, 'never more on a ridge than in the furrow beside it');
  // and with much more it covers the ridges too
  assert.ok(mossAt({ low: 0.1, up: 0, shade: 1, height: 0.95 }, mossAmounts(RECIPE.oak, { damp: 3 })) > 0.9, 'over the ridges in the end');
  // however damp, an upright trunk still reads as bark: a fifth to a third of it bare, the lit side and the ridge tops
  // first (sampled over its lower 4 m, every side, furrow to ridge, the patch noise and streaks)
  for (const id of ['oak', 'beech', 'willow']) {
    const W = mossAmounts(RECIPE[id], { damp: 3 }); let bare = 0, n = 0;
    for (let low = 0.1; low < 4; low += 0.2) for (let sh = -1; sh <= 1; sh += 0.25) for (let h = 0; h <= 1; h += 0.125) for (const nz of [0.2, 0.5, 0.8]) for (const st of [0.25, 0.5, 0.75]) { n++; if (mossAt({ low, up: 0, shade: sh, height: h, noise: nz, streak: st }, W) < 0.5) bare++; }
    assert.ok(bare / n >= 0.2, id + ' at the most damp keeps ' + (100 * bare / n).toFixed(0) + ' % of its bark');
  }
  assert.equal(mossAt({ low: 2, up: 0, shade: -1, height: 0.9 }, mossAmounts(RECIPE.oak, { damp: 3 })), 0, 'the lit side\'s ridge tops bare at the most damp');
  // the top edge: up the furrows first (a tongue), not a level line
  const D1 = mossAmounts(RECIPE.oak, { damp: 1 }), hiF = (hh) => { let top = 0; for (let low = 0; low < 3; low += 0.01) if (mossAt({ low, up: 0, shade: 1, height: hh }, D1) > 0.5) top = low; return top; };
  assert.ok(hiF(0.05) > hiF(0.6) + 0.08, 'moss climbs higher in a furrow (' + hiF(0.05).toFixed(2) + ' m) than on a ridge (' + hiF(0.6).toFixed(2) + ' m)');
  // a dry kind, or none: nowhere
  assert.equal(mossAt({ low: 0, up: 1, shade: 1, height: 0 }, mossAmounts(RECIPE.saguaro, { damp: 3 })), 0);
  assert.equal(mossAt({ low: 0, up: 1, shade: 1, height: 0 }, [0, 0, 1]), 0);
});

test('the shader lines are only there when a kind has moss (FLORA_MOSS) and use the JS rules', () => {
  assert.match(MOSS_GLSL, /^\s*#ifdef FLORA_MOSS/); assert.match(MOSS_BODY, /^\s*#ifdef FLORA_MOSS/);
  assert.match(MOSS_BODY, /0\.6 \* mLow \+ 0\.6 \* mUp \+ 0\.32 \* mShade/);
  const src = readFileSync(fileURLToPath(new URL('../lib/moss.js', import.meta.url)), 'utf8');
  assert.match(src, /0\.6 \* sLow \+ 0\.6 \* sUp \+ 0\.32 \* sShade/, 'the JS mirror has the same weights');
});

// the library, with a stand-in for three.js (as far.test.mjs does), to see which material each kind gets
async function library() {
  const src = readFileSync(fileURLToPath(new URL('../lib/flora.js', import.meta.url)), 'utf8'), lib = new URL('../lib/', import.meta.url).href;
  const dir = mkdtempSync(join(tmpdir(), 'flora-moss-')), file = join(dir, 'flora.mjs');
  const body = src.replace("import * as THREE from 'three';", 'class V4 { constructor(...a) { this.set(...a); } set(x = 0, y = 0, z = 0, w = 0) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } } class SM { constructor(o) { Object.assign(this, o); this.userData = {}; this.defines = { ...(o.defines || {}) }; } } const __any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : __any()), apply: () => __any(), construct: () => __any() }); const THREE = new Proxy({ Vector4: V4, ShaderMaterial: SM, DoubleSide: 2 }, { get: (t, k) => (k in t ? t[k] : __any()) });').replace(/from '\.\/([a-z]+\.js)\?v=\d+'/g, (_, f) => `from '${lib}${f}'`);
  writeFileSync(file, body + '\nexport const __FRAG = FRAG, __VERT = VERT;\n');
  try { return await import(pathToFileURL(file).href); } finally { setTimeout(() => rmSync(dir, { recursive: true, force: true }), 2000); }
}
test('a kind with no moss and no fine strip is drawn by the shared material; moss at zero takes the moss lines out', async () => {
  const L = await library(), F = L.Flora.prototype;
  const self = { material: { defines: { FLORA_BARK_DEPTH: 2 }, alphaToCoverage: true }, uniforms: {}, atlas2: null, barkDepth: 2, barkFine: false, renderer: null, mossSet: { ...MOSS_START }, _kindMats: new Map(), _fineOn: F._fineOn, _fineSheet() {}, _kindSync: F._kindSync, _kindMaterial: F._kindMaterial };
  assert.equal(self._kindMaterial(RECIPE.saguaro, 1), self.material, 'a cactus: the shared material');
  assert.equal(self._kindMaterial(RECIPE.tulip || RECIPE.daisy, 1), self.material, 'a flower: the shared material');
  const m = self._kindMaterial(RECIPE.oak, 1);
  assert.notEqual(m, self.material); assert.equal(m.defines.FLORA_MOSS, 1, 'the oak has moss as it usually is');
  self.mossSet = { ...MOSS_START, on: false }; self._kindSync(m);
  assert.equal(m.defines.FLORA_MOSS, undefined, 'switched off: no moss lines'); assert.equal(m.defines.FLORA_FINE, undefined, 'and the fine strip off');
  assert.deepEqual(Object.keys(m.defines).sort(), Object.keys(self.material.defines).sort(), 'the same program as the shared material');
  self.mossSet = { ...MOSS_START, damp: 0, lichen: 0 }; self._kindSync(m); assert.equal(m.defines.FLORA_MOSS, undefined, 'dry and no lichen: none');
  self.barkDepth = 1; self.barkFine = true; self._kindSync(m); assert.equal(m.defines.FLORA_FINE, undefined, 'never the fine strip at the cheapest bark level');
  // the fantasy shaders are still made from the library's (their splice points each found once)
  const { fxShaders } = await import('../lib/fantasy.js'); assert.doesNotThrow(() => fxShaders(L.__VERT, L.__FRAG));
});

test('each kind\'s own strip (the oak\'s, the beech\'s): twice the detail, its shared strip\'s light and colour, open 0.5, no seam round the trunk', () => {
  const f = paintBarkFine('real');
  assert.equal(f.width, BARK_FINE.strip * BARK_FINE.slots.length); assert.equal(f.height, BARK_FINE.h);
  assert.equal(BARK_FINE.strip, 2 * BARK.strip); assert.equal(BARK_FINE.h, 2 * BARK.h);
  for (const [id, slot] of Object.entries(BARK_FINE.of)) { assert.ok(RECIPE[id], id + ' is a kind'); assert.equal(BARK_FINE.slots[slot], id); }
  const s = barkStrips('real'); bakeDepth(s.rgba, s.heights);
  f.stats.forEach((st, si) => {
    const sh = barkIndex(RECIPE[st.name].wood.bark || 'oak'); let l = 0, g = 0;
    for (let y = 0; y < BARK.h; y++) for (let x = sh * BARK.strip; x < (sh + 1) * BARK.strip; x++) { const o = (y * BARK.w + x) * 4; l += s.rgba[o]; g += s.rgba[o + 1]; }
    l /= BARK.strip * BARK.h * 255; g /= BARK.strip * BARK.h * 255;
    assert.ok(Math.abs(st.lum - l) < 0.01, st.name + ' light ' + st.lum + ' against ' + l); assert.ok(Math.abs(st.green - g) < 0.015, st.name + ' colour ' + st.green + ' against ' + g);
    assert.ok(Math.abs(st.open - 0.5) < 0.01, st.name + ' open');
    // round the trunk: the shader reads 3 % to 97 % of the strip; the last column read runs on into the first
    // (the two columns either side of the join stand about 1.6 columns apart on the bark: set against steps of 2)
    const SW = BARK_FINE.strip, x0 = si * SW + Math.round(0.03 * SW), x1 = si * SW + Math.round(0.97 * SW) - 1, W = f.width; let jump = 0, inside = 0;
    for (let y = 0; y < BARK_FINE.h; y++) { const a = (y * W + x0) * 4, b = (y * W + x1) * 4, c = (y * W + x0 + 2) * 4; jump += Math.abs(f.rgba[a] - f.rgba[b]); inside += Math.abs(f.rgba[a] - f.rgba[c]); }
    assert.ok(jump < inside * 1.15, st.name + ': no seam: ' + jump + ' across the join against ' + inside + ' between neighbours');
  });
});
