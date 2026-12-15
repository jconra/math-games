// FLORA FANTASY 2: three more things a recipe can ask for (glassy faceted parts that catch the light, hollow parts with a
// mouth, caps with an underside of their own) and the five plants that use them. A plant that asks for none of them grows
// exactly as before: no second corner code, no mouths, and its shader is compiled without the new lines.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { growPlant, joinCheck, FX2, fxTwo } from '../lib/grow.js';
import { RECIPES, RECIPE } from '../lib/recipes.js';
import { fxNumbers, fxShaders, mouthsOf } from '../lib/fantasy.js';

const FIVE = ['crystalShrub', 'pitcherGiant', 'mushroomTree', 'coralBush', 'coralBushBlue', 'skyReed'];
const ROUND_ONE = ['glowFern', 'lanternTree', 'shySpiral', 'eyeFlower', 'tentacleVine', 'floatingPuffball', 'flytrap', 'moonbell'];
const count2 = (p, bit) => { let n = 0; if (p.fx2) for (const c of p.fx2) if (c & bit) n++; return n; };

test('the five plants (the coral in two colours) are in the Fantasy group with the eight before them', () => {
  for (const id of [...FIVE, ...ROUND_ONE]) { assert.ok(RECIPE[id], id + ' missing'); assert.equal(RECIPE[id].family, 'Fantasy', id); }
  assert.equal(RECIPES.filter((r) => r.family === 'Fantasy').length, FIVE.length + ROUND_ONE.length);
});

test('a plant that asks for none of the three has no second code and no mouths, and is compiled without the new lines', () => {
  for (const r of RECIPES) {
    const asks = FIVE.includes(r.id) && r.id !== 'mushroomTree' && r.id !== 'coralBush' && r.id !== 'coralBushBlue';
    assert.equal(fxTwo(r), asks, r.id);
    const p = growPlant(r, { quality: 'potato', seed: 2 });
    if (!asks) assert.equal(p.fx2, undefined, r.id);
    if (!['pitcherGiant', 'pitcherPlant', 'sarracenia', 'sarraceniaWhite'].includes(r.id)) assert.equal(p.mouths, undefined, r.id);          // (FLORA NEAR: and the trumpet pitchers)          // (FLORA ANSWERS: the real pitcher plant tells its mouths too)
  }
});

test('glass, thin skin and liquid: carried by the corners that ask, at every quality and age', () => {
  for (const quality of ['potato', 'normal', 'gaming']) for (const growth of [0.3, 1]) {
    const tag = `${quality} ${growth}`, cr = growPlant(RECIPE.crystalShrub, { quality, growth, seed: 3 });
    assert.equal(cr.fx2.length, cr.vertices, tag);
    assert.ok(count2(cr, FX2.glass) > 0, 'crystal shrub ' + tag + ': no glass');
    assert.ok(count2(cr, FX2.glass) < cr.vertices, 'crystal shrub ' + tag + ': its stems are glass too');
    const sr = growPlant(RECIPE.skyReed, { quality, growth, seed: 3 });
    assert.ok(count2(sr, FX2.skin) > 0, 'sky-reed ' + tag + ': no thin skin');
    const pg = growPlant(RECIPE.pitcherGiant, { quality, growth, seed: 3 });
    assert.ok(count2(pg, FX2.liquid) > 0, 'pitcher ' + tag + ': no liquid');
  }
});

test('the pitcher giant tells a game where each mouth is, how wide and how deep, and where its liquid stands', () => {
  const r = RECIPE.pitcherGiant;
  for (const seed of [1, 2, 3]) {
    const p = growPlant(r, { quality: 'normal', seed }), M = p.mouths;
    assert.ok(M.length >= 5, 'seed ' + seed + ': ' + M.length + ' mouths');
    for (const m of M) {
      assert.ok(m.r > 0.02 && m.depth > 0.05, JSON.stringify(m));
      assert.ok(m.liquid > m.p[1] - m.depth - 1e-6 && m.liquid < m.p[1], 'liquid between floor and rim');
      assert.ok(Math.abs(Math.hypot(...m.up) - 1) < 1e-6, 'up is a direction');
    }
    assert.ok(Math.max(...M.map((m) => m.r * 2)) > 0.6, 'the biggest mouth is wider than a person: ' + Math.max(...M.map((m) => m.r * 2)).toFixed(2));
    assert.ok(M.some((m) => m.r < Math.max(...M.map((q) => q.r)) * 0.7), 'smaller pitchers growing beside the big ones');
  }
  const p = growPlant(r, { quality: 'normal', seed: 1 }), m0 = p.mouths[0], w = mouthsOf(p, 10, 2, -4, Math.PI / 2, 1.5)[0];
  assert.ok(Math.abs(w.p[1] - (2 + m0.p[1] * 1.5)) < 1e-9 && Math.abs(w.r - m0.r * 1.5) < 1e-9, 'placed and sized as the copy is');
  assert.ok(Math.abs(w.p[0] - (10 + m0.p[2] * 1.5)) < 1e-9 && Math.abs(w.p[2] - (-4 - m0.p[0] * 1.5)) < 1e-9, 'turned as three.js turns the copy');
  assert.deepEqual(mouthsOf(growPlant(RECIPE.oak, { quality: 'potato' })), [], 'a plant with no mouths');
});

test('young: each plant has its own young form, smaller, and still drawn', () => {
  for (const id of FIVE) {
    const big = growPlant(RECIPE[id], { quality: 'normal', seed: 1 });
    for (const growth of [0.15, 0.4]) { const y = growPlant(RECIPE[id], { quality: 'normal', growth, seed: 1 }); assert.ok(y.triangles > 20 && y.height < big.height * (growth + 0.25), `${id} ${growth}: ${y.height.toFixed(2)} of ${big.height.toFixed(2)}`); }
  }
});

test('the five: every part on what carries it, nothing through anything, at every quality, age and seed', () => {
  const bad = [];
  for (const id of FIVE) for (const quality of ['potato', 'normal', 'gaming']) for (const growth of [0.15, 0.4, 1]) for (const seed of [1, 2]) {
    const c = joinCheck(RECIPE[id], { quality, growth, seed });
    if (c.overAll || c.through.length || c.bareStalks) bad.push(`${id} ${quality} g${growth} s${seed}: gaps ${c.overAll} through ${c.through.length} bare ${c.bareStalks}`);
  }
  assert.deepEqual(bad, []);
});

test('none of the five costs more than its quality target (within 5%)', () => {
  for (const id of FIVE) for (const quality of ['potato', 'normal', 'gaming']) {
    const r = RECIPE[id], want = r.quality[quality], p = growPlant(r, { quality, seed: 1 });
    assert.ok(p.triangles <= want * 1.05, `${id} ${quality}: ${p.triangles} triangles for a target of ${want}`);
  }
});

test('the mushroom tree and the sky-reed: an underside of their own, seen from below', () => {
  for (const id of ['mushroomTree', 'skyReed']) for (const quality of ['potato', 'normal', 'gaming']) {
    const p = growPlant(RECIPE[id], { quality, seed: 1 }); let down = 0;
    for (let i = 0; i < p.vertices; i++) if (p.normal[i * 3 + 1] < -0.5 && p.position[i * 3 + 1] > p.height * 0.5) down++;
    assert.ok(down > 30, `${id} ${quality}: ${down} corners face down high up`);
  }
});

test('the fantasy shader: the new lines only under FX_TWO and FX_TUCK; a recipe\'s glass numbers', () => {
  const src = readFileSync(fileURLToPath(new URL('../lib/flora.js', import.meta.url)), 'utf8'), lib = new URL('../lib/', import.meta.url).href;
  const dir = mkdtempSync(join(tmpdir(), 'flora-fx2-')), file = join(dir, 'shaders.mjs');
  try {
    const body = src.replace("import * as THREE from 'three';", 'const __any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : __any()), apply: () => __any(), construct: () => __any() }); const THREE = __any();').replace(/from '\.\/([a-z]+\.js)\?v=\d+'/g, (_, f) => `from '${lib}${f}'`);
    writeFileSync(file, body + '\nexport const __VERT = VERT, __FRAG = FRAG;\n');
    return import(pathToFileURL(file).href).then(({ __VERT, __FRAG }) => {
      assert.ok(!__VERT.includes('vFx2') && !__FRAG.includes('vFx2'), 'the library\'s own shader has none of it');
      const S = fxShaders(__VERT, __FRAG);
      const outside = (s, w) => s.split('#ifdef FX_TWO').map((part, i) => (i === 0 ? part : part.slice(part.indexOf('#endif')))).join('').includes(w);
      for (const w of ['vFx2', 'uFxK', 'uFxL']) { assert.ok(S.fragmentShader.includes(w), w); assert.ok(!outside(S.fragmentShader, w), w + ' outside FX_TWO'); }
      assert.ok(S.vertexShader.includes('#ifdef FX_TUCK'), 'tuck');
    });
  } finally { setTimeout(() => rmSync(dir, { recursive: true, force: true }), 2000); }
});

test('glass numbers: the library\'s own unless a recipe asks', () => {
  const n = fxNumbers(RECIPE.crystalShrub), d = fxNumbers({ fx: {} });
  assert.equal(n.K[0], RECIPE.crystalShrub.fx.glassLook.sharp); assert.equal(n.K[1], RECIPE.crystalShrub.fx.glassLook.flash);
  assert.ok(d.K[0] > 10 && d.K[3] === 1 && d.L[0] === 1, 'defaults');
});
