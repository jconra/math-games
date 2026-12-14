// FLORA FANTASY 1: the three things a recipe can ask for beyond a real plant (lib/fantasy.js: glow on any part,
// noticing a visitor, floating parts) and the six plants of another world that use them. A plant that asks for none
// of them has no fantasy numbers at all (drawn by the library's own shader, as before); each fantasy plant carries
// what it asks for, at every quality and age; a visitor is noticed, held and let go as a shy plant needs.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { growPlant, joinCheck, FX } from '../lib/grow.js';
import { RECIPES, RECIPE } from '../lib/recipes.js';
import { Visitors, shutAt, fxNumbers, fxShaders, VIS_MAX, VIS_STRIDE } from '../lib/fantasy.js';

const SIX = ['glowFern', 'lanternTree', 'shySpiral', 'eyeFlower', 'tentacleVine', 'floatingPuffball'];
const count = (p, bit) => { let n = 0; for (const c of p.fx) if (c & bit) n++; return n; };
const hoverW = (c) => Math.floor(c / FX.hover) % 16;

test('the six fantasy plants are in the library, in the Fantasy group with the flytrap and the moonbell', () => {
  for (const id of [...SIX, 'flytrap', 'moonbell']) { assert.ok(RECIPE[id], id + ' missing'); assert.equal(RECIPE[id].family, 'Fantasy', id); }
  for (const id of SIX) assert.ok(RECIPE[id].fx, id + ' asks for nothing of its own');
});

test('a plant that asks for no fantasy part has no fantasy numbers (drawn as before)', () => {
  for (const r of RECIPES) if (!r.fx) { const p = growPlant(r, { quality: 'potato', seed: 2 }); assert.equal(p.fx, undefined, r.id); }
});

test('each fantasy plant carries what it asks for, at every quality and age, one code a corner', () => {
  for (const id of SIX) for (const quality of ['map', 'potato', 'normal', 'gaming']) for (const growth of [0.15, 0.5, 1]) {
    const r = RECIPE[id], p = growPlant(r, { quality, growth, seed: 3 }), tag = `${id} ${quality} ${growth}`;
    assert.equal(p.fx.length, p.vertices, tag);
    if (quality === 'map') continue;          // (the Map form: the cheapest outline of a plant, for a map of a hundred thousand)
    const fx = r.fx;
    if (fx.glow && growth >= 0.9 && !(quality === 'potato' && fx.glow.every((g) => g.what === 'head'))) {          // (a head that glows: modelled heads only; far off, a head is a card of its picture)
      let lit = 0; for (let i = 0; i < p.vertices; i++) if (p.wind[i * 4] % 32 > 0) lit++; assert.ok(lit > 0, tag + ': nothing glows'); }
    if (fx.glow && fx.glow.some((g) => g.pulse) && growth >= 0.9 && !(quality === 'potato' && fx.glow.every((g) => g.what === 'head'))) assert.ok(count(p, FX.pulse) > 0, tag + ': no pulse');
    if (fx.visit && fx.visit.how === 'look' && growth >= 0.6) assert.ok(count(p, FX.look) > 0, tag + ': no head to turn');
    if (fx.visit && fx.visit.how !== 'look') assert.ok(count(p, FX.visit) > p.vertices * 0.5, tag + ': most of it should answer a visitor');
    if (fx.close && growth >= 0.6) assert.ok(count(p, FX.close) > 0, tag + ': no petals to close');
    if (fx.hover && growth >= 0.5 && quality !== 'map') {
      let up = 0; for (const c of p.fx) if (hoverW(c) > 0) up++;
      assert.ok(up > 0, tag + ': nothing floats');
      assert.ok(count(p, FX.disc) >= 4, tag + ': no shadow under a floating part');
      for (const c of p.fx) if (c & FX.disc) assert.ok(hoverW(c) > 0, tag + ': a shadow card that does not follow its part');
    }
  }
});

test('the floating puffball: its held globes ride on threads that follow them more toward the tip; the free ones have no stalk', () => {
  const p = growPlant(RECIPE.floatingPuffball, { quality: 'gaming', seed: 1 }), ws = new Set();
  for (const c of p.fx) if (!(c & FX.disc)) ws.add(hoverW(c));
  assert.ok(ws.has(0) && ws.has(15) && [...ws].some((w) => w > 0 && w < 15), 'threads should ramp from still at their foot to the globe: ' + [...ws].sort((a, b) => a - b));
  assert.ok(count(p, FX.free) > 0, 'no free globes');
});

test('fantasy plants: every part on what carries it at every quality, the free-floating ones marked as meant to float', () => {
  const bad = [];
  for (const id of SIX) for (const quality of ['potato', 'normal', 'gaming']) for (const growth of [0.3, 1]) for (const seed of [1, 2]) {
    const c = joinCheck(RECIPE[id], { quality, growth, seed });
    if (c.overAll || c.through.length || c.bareStalks) bad.push(`${id} ${quality} ${growth} ${seed}: ${JSON.stringify(c.gaps.filter((g) => g.gap > g.tol).slice(0, 2))} ${JSON.stringify(c.through.slice(0, 2))} bare ${c.bareStalks}`);
  }
  assert.deepEqual(bad, [], bad.join('\n'));
  const r = RECIPE.floatingPuffball, unmarked = { ...r, axes: r.axes.map((a) => ({ ...a, floats: undefined })) };
  assert.equal(joinCheck(r, { quality: 'gaming' }).overAll, 0);
  assert.ok(joinCheck(unmarked, { quality: 'gaming' }).overAll > 0, 'without the mark the free globes should be found floating (the check sees them)');
});

test('no fantasy plant costs more than its quality target (within 5%)', () => {
  for (const id of SIX) for (const quality of ['potato', 'normal', 'gaming']) {
    const r = RECIPE[id], want = r.quality && r.quality[quality]; if (!want) continue;
    const p = growPlant(r, { quality, seed: 1 });
    assert.ok(p.triangles <= want * 1.05, `${id} ${quality}: ${p.triangles} triangles for a target of ${want}`);
  }
});

test('a shy plant: shut while a visitor is near, held a moment after it goes, back open once it has been gone long enough', () => {
  const v = new Visitors({ Vector4: class { constructor(x, y, z, w) { this.set(x, y, z, w); } set(x, y, z, w) { Object.assign(this, { x, y, z, w }); return this; } } });
  const base = [0, 0, 0], o = { near: 2.5, recover: 6, hold: 1 };
  let t = 0; const step = (p, secs) => { for (let k = 0; k < secs * 20; k++) { t += 0.05; v.set(p ? [p] : []); v.update(t); } };
  step([10, 0, 0], 2); assert.equal(shutAt(v, base, t, o), 0, 'far away: open');
  step([1, 0, 0.5], 1); assert.ok(shutAt(v, base, t, o) > 0.99, 'near: shut');
  step(null, 0.5); assert.ok(shutAt(v, base, t, o) > 0.99, 'just gone: still shut');
  step(null, 3); const mid = shutAt(v, base, t, o); assert.ok(mid > 0.05 && mid < 0.95, 'coming back: ' + mid);
  step(null, 6); assert.ok(shutAt(v, base, t, o) < 0.01, 'long gone: open');
  // a visitor walking straight past, close by, without stopping: shut as it passes, open again after
  t = 100; const w = new Visitors({ Vector4: v.uniform[0].constructor });
  for (let k = 0; k <= 130; k++) { t += 0.05; w.set([[-5 + k * 0.05, 0, 1]]); w.update(t); }          // (at a slow walk, a metre a second: it passed by a second and a half ago)
  assert.ok(shutAt(w, base, t, o) > 0.9, 'just passed by: still shut (' + shutAt(w, base, t, o) + ')');
  for (let k = 0; k < 240; k++) { t += 0.05; w.set([[1.5 + k * 0.05, 0, 1]]); w.update(t); }
  assert.ok(shutAt(w, base, t, o) < 0.01, 'it walked on long ago: open');
  assert.equal(w.uniform.length, VIS_MAX * VIS_STRIDE);
});

test('the fantasy shader is the library\'s own with its lines added once each; the library\'s own has none of them', () => {
  const src = readFileSync(fileURLToPath(new URL('../lib/flora.js', import.meta.url)), 'utf8'), lib = new URL('../lib/', import.meta.url).href;
  const dir = mkdtempSync(join(tmpdir(), 'flora-fx-')), file = join(dir, 'shaders.mjs');
  try {
    const body = src.replace("import * as THREE from 'three';", 'const __any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : __any()), apply: () => __any(), construct: () => __any() }); const THREE = __any();').replace(/from '\.\/([a-z]+\.js)\?v=\d+'/g, (_, f) => `from '${lib}${f}'`);
    writeFileSync(file, body + '\nexport const __VERT = VERT, __FRAG = FRAG;\n');
    return import(pathToFileURL(file).href).then(({ __VERT, __FRAG }) => {
      for (const w of ['uVis', 'vFx', 'uFx', 'fxShut']) { assert.ok(!__VERT.includes(w) && !__FRAG.includes(w), 'the library\'s own shader has ' + w); }
      const S = fxShaders(__VERT, __FRAG);
      for (const w of ['fxShut', 'fxTarget', 'WRITHING', 'FLOATING', 'SHY', 'LOOK', 'REACH', 'CLOSING']) assert.ok(S.vertexShader.includes(w), w);
      assert.ok(S.fragmentShader.includes('uFxG') && S.fragmentShader.includes('vFx.zw'), 'fragment additions');
      assert.equal(S.vertexShader.split('floraSway(').length, __VERT.split('floraSway(').length, 'the wind is still called once');
    });
  } finally { setTimeout(() => rmSync(dir, { recursive: true, force: true }), 2000); }
});

test('a recipe\'s fantasy numbers', () => {
  const n = fxNumbers(RECIPE.shySpiral); assert.equal(n.B[1], 1); assert.equal(n.B[0], 2.6);
  assert.equal(fxNumbers(RECIPE.eyeFlower).B[1], 2); assert.equal(fxNumbers(RECIPE.tentacleVine).B[1], 3);
  assert.ok(fxNumbers(RECIPE.eyeFlower).E[0] > 0.5, 'the eye flower closes at night');
  assert.equal(fxNumbers(RECIPE.glowFern).H[2], RECIPE.glowFern.fx.day);
  assert.equal(fxNumbers({ fx: {} }).H[2], 1, 'no day share: the library\'s own glow rule');
});
