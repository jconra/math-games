// FLORA NEAR 2: far trees turn from their picture into the real tree further out (the picture never soft); a stand's
// shadows all let go when it is; leaf clumps hanging from twigs that are not drawn are left out by construction; six
// more trees' Potato forms (and the baobab's) made to read as their Normal form; the trumpet pitchers on plain ground,
// the white-topped one's veins as lines.
//   nice -n 10 node --test labs/flora/tests/near2.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { growPlant, joinCheck, cellsOf } from '../lib/grow.js';
import { RECIPE, RECIPES } from '../lib/recipes.js';
import { packCells, CELL_NAMES, PAGE_ONE_LAST } from '../lib/cells.js';

// flora.js with a stand-in for three.js, as far.test.mjs loads it
async function library() {
  const src = readFileSync(fileURLToPath(new URL('../lib/flora.js', import.meta.url)), 'utf8'), lib = new URL('../lib/', import.meta.url).href;
  const dir = mkdtempSync(join(tmpdir(), 'flora-near2-')), file = join(dir, 'flora.mjs');
  const body = src.replace("import * as THREE from 'three';", 'const __any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : __any()), apply: () => __any(), construct: () => __any() }); const THREE = __any();').replace(/from '\.\/([a-z]+\.js)\?v=\d+'/g, (_, f) => `from '${lib}${f}'`);
  writeFileSync(file, body);
  try { return await import(pathToFileURL(file).href); } finally { setTimeout(() => rmSync(dir, { recursive: true, force: true }), 2000); }
}
function fakeFlora() {
  return { renderer: { getDrawingBufferSize: () => ({ x: 1600, y: 1000 }) }, uniforms: { uTint: { value: { copy() {} } } }, barkDepth: 2, _shadows: new Set(),
    geometry(id, o) { return { id, o, userData: { plant: { height: 10, radius: 3, triangles: 2500 } }, setAttribute() {}, dispose() {} }; },
    recipeOf: (id) => RECIPE[id], materialOf: () => ({}), shadowOf: () => null,
    _picture(g, far) { return { R: 6.2, views: far.views, bytes: 1, dispose() {}, material: {} }; },
    _imposter() { return { bytes: 1, dispose() {}, material: {} }; } };
}
const same = (a, b) => a.triangles === b.triangles && a.position.length === b.position.length && a.position.every((x, i) => x === b.position[i]) && a.colA.every((x, i) => x === b.colA[i]);
const camera = (x, y, z) => ({ isPerspectiveCamera: true, fov: 50, position: { x, y, z } });

test('the picture takes over where the tree is 100 pixels tall on screen, at every quality (was 160, 180, 150)', async () => {
  const { Flora, FAR } = await library();
  for (const q of ['potato', 'normal', 'gaming']) {
    assert.equal(FAR[q].px, 100, q);
    const st = Flora.prototype.stand.call(fakeFlora(), 'oak', 4, { quality: q });
    assert.equal(st.handPx, 100, q + ': a stand starts at it');
    const [s1] = st.stepsFor(camera(0, 1.7, 0)); st.handPx = 200; const [s1b] = st.stepsFor(camera(0, 1.7, 0));
    assert.ok(Math.abs(s1 / s1b - 2) < 1e-9, q + ': and its own handPx moves it (the Flora Lab\'s slider): half the pixels, twice as far');
  }
});

test('a stand let go lets go of both shadow pictures of a shy plant, not only the first (one was left behind)', async () => {
  const { Flora } = await library(), f = fakeFlora(), st = Flora.prototype.stand.call(f, 'oak', 4, { quality: 'normal' });
  const gone = []; const tex = (n) => ({ dispose: () => gone.push(n) });
  st.shadow = { userData: { flora: { tex: tex('tex'), tex2: tex('tex2'), shy: true } }, geometry: { dispose() {} }, material: { dispose() {} } }; f._shadows.add(st.shadow);
  st.dispose();
  assert.deepEqual(gone.sort(), ['tex', 'tex2']); assert.equal(f._shadows.size, 0);
  const g2 = []; const st2 = Flora.prototype.stand.call(f, 'oak', 4, { quality: 'normal' });
  st2.shadow = { userData: { flora: { tex: { dispose: () => g2.push('tex') } } }, geometry: { dispose() {} }, material: { dispose() {} } }; st2.dispose();
  assert.deepEqual(g2, ['tex'], 'a plain shadow: its one picture');
});

test('the birch: at Potato no leaf clump on wood not drawn is left loose in the air (onWood); its Normal and Gaming forms as they were', () => {
  for (const seed of [1, 3, 5]) {
    const c = joinCheck(RECIPE.birch, { quality: 'potato', seed, wind: false });
    assert.equal(c.hangLoose, 0, `seed ${seed}`); assert.equal(c.farMasses, 0, `seed ${seed}: no clump held only through two others`); assert.equal(c.overAll, 0, `seed ${seed}: nothing off what carries it`);
    const bare = { ...RECIPE.birch, tierForms: { potato: { ...RECIPE.birch.tierForms.potato, foliage: null } } };
    assert.ok(joinCheck(bare, { quality: 'potato', seed, wind: false }).hangLoose > 0, `seed ${seed}: without onWood the check sees the loose clumps`);
  }
  for (const quality of ['normal', 'gaming']) assert.ok(same(growPlant(RECIPE.birch, { quality, seed: 3 }), growPlant({ ...RECIPE.birch, tierForms: null }, { quality, seed: 3 })), quality);
});

const NEAR2 = ['redbud', 'japaneseMaple', 'japaneseMapleGreen', 'pinyon', 'lilac', 'lilacWhite', 'rhododendron', 'cottonwood', 'baobab'];

test('the six trees and the baobab: their Potato form changed, every other form exactly as without the change', () => {
  for (const id of NEAR2) {
    const r = RECIPE[id], bare = { ...r, tierForms: null };
    assert.ok(r.tierForms && r.tierForms.potato, id);
    for (const o of [{ quality: 'normal', seed: 3 }, { quality: 'gaming', seed: 2 }, { triangles: 300, seed: 1 }, { quality: 'map', seed: 1 }]) assert.ok(same(growPlant(r, o), growPlant(bare, o)), `${id} ${JSON.stringify(o)} unchanged`);
    assert.ok(!same(growPlant(r, { quality: 'potato', seed: 3 }), growPlant(bare, { quality: 'potato', seed: 3 })), id + ': its Potato form is changed');
  }
});

test('each of them at Potato: nothing off what carries it, and its triangles within what the report says (lilacs, rhododendron, cottonwood over)', () => {
  const over = { lilac: 1.15, lilacWhite: 1.15, rhododendron: 1.06, cottonwood: 1.35, baobab: 1.6 };          // (the baobab: FLORA NEAR 3 draws its small branches at Potato, about 610 to 670 triangles, not 450)
  for (const id of NEAR2) for (const seed of [1, 3]) {
    const r = RECIPE[id], c = joinCheck(r, { quality: 'potato', seed });
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} seed ${seed}: a part off what carries it`);
    const t = growPlant(r, { quality: 'potato', seed }).triangles, was = growPlant({ ...r, tierForms: null }, { quality: 'potato', seed }).triangles;
    assert.ok(t <= was * (over[id] ?? 1.02), `${id} seed ${seed}: ${t} triangles, its old Potato form ${was}`);
  }
});

test('the baobab at Potato: no clump of its crown held only through two others (the ones left above its limbs)', () => {
  for (const seed of [1, 3]) assert.equal(joinCheck(RECIPE.baobab, { quality: 'potato', seed, wind: false }).hangLoose, 0, 'seed ' + seed);
});

test('the trumpet pitchers stand on plain ground: no pool, and still marked as plants of wet ground', () => {
  for (const id of ['sarracenia', 'sarraceniaWhite']) {
    const r = RECIPE[id]; assert.equal(r.water, undefined, id + ': no pool'); assert.equal(r.family, 'Water and waterside', id);
    for (const quality of ['potato', 'normal', 'gaming']) { const c = joinCheck(r, { quality, seed: 1 }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${quality}: nothing in the air`); }
  }
});

test('the white-topped trumpet\'s veins are a picture of lines on its top and hood; the yellow one and page one of the atlas unchanged', () => {
  assert.ok(CELL_NAMES.indexOf('pitcherVeins') > CELL_NAMES.indexOf(PAGE_ONE_LAST), 'on the second page, after every picture there was');
  assert.ok(cellsOf(RECIPE.sarraceniaWhite).includes('pitcherVeins')); assert.ok(!cellsOf(RECIPE.sarracenia).includes('pitcherVeins'));
  const uv = packCells().uv, P = uv.pitcherVeins, p = growPlant(RECIPE.sarraceniaWhite, { quality: 'normal', seed: 1, uv });
  let onIt = 0; for (let i = 0; i < p.uv.length / 2; i++) { const u = p.uv[2 * i], v = p.uv[2 * i + 1]; if (u >= P[0] - 1e-6 && u <= P[2] + 1e-6 && v >= P[1] - 1e-6 && v <= P[3] + 1e-6) onIt++; }
  assert.ok(onIt > 200, onIt + ' corners laid on the vein picture');
  const y = growPlant(RECIPE.sarracenia, { quality: 'normal', seed: 1, uv }); let onY = 0; for (let i = 0; i < y.uv.length / 2; i++) { const u = y.uv[2 * i], v = y.uv[2 * i + 1]; if (u >= P[0] && u <= P[2] && v >= P[1] && v <= P[3]) onY++; }
  assert.equal(onY, 0, 'the yellow one has none');
  assert.equal(growPlant(RECIPE.sarraceniaWhite, { quality: 'normal', seed: 1 }).triangles, p.triangles, 'no more triangles for it');
});
