// FLORA PALMS: the palms and odd trees from the Plant list (Joshua tree, fan palm, dragon's blood tree, bamboo, banana,
// tumbleweed, and the coconut palm held up again against photographs), and the rules they brought: wood that turns with
// the season (the tumbleweed's stems drying to straw), and each costing no more than its kind already did.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, joinCheck } from '../lib/grow.js';
import { RECIPE, inAutumn } from '../lib/recipes.js';
import { CELLS } from '../lib/cells.js';
import { FLOWERS } from '../lib/flower.js';

const quiet = { light: false };
const PALMS = ['joshuaTree', 'fanPalm', 'dragonTree', 'bamboo', 'banana', 'tumbleweed', 'tumbleweedLoose'];
const tris = (id, q) => growPlant(RECIPE[id], { quality: q, ...quiet }).triangles;

test('the new ones are in the library, each in its group', () => {
  const group = { joshuaTree: 'Desert', dragonTree: 'Desert', tumbleweed: 'Desert', tumbleweedLoose: 'Desert', fanPalm: 'Palms, ferns and cycads', bamboo: 'Palms, ferns and cycads', banana: 'Palms, ferns and cycads' };
  for (const id of PALMS) assert.equal(RECIPE[id]?.family, group[id], id);
  assert.equal(RECIPE.palm.label, 'Coconut palm');          // (the coconut palm was in the library already: held up again, not made twice)
  for (const c of ['fanLeaf', 'bananaLeaf', 'bananaTorn', 'bamboo', 'tumble', 'banana', 'spikes']) assert.ok(CELLS[c], c);
  assert.ok(FLOWERS.joshua);
});

test('each costs no more than its kind: a palm the palm, a tree the birch, a shrub the sagebrush', () => {
  const kind = { fanPalm: 'palm', banana: 'palm', joshuaTree: 'birch', dragonTree: 'birch', bamboo: 'birch', tumbleweed: 'sagebrush', tumbleweedLoose: 'sagebrush' };
  for (const q of ['potato', 'normal', 'gaming']) {
    const ref = (k) => (k === 'birch' ? Math.max(tris(k, q), [732, 2862, 6814][['potato', 'normal', 'gaming'].indexOf(q)]) : tris(k, q));          // (the birch as it cost before FLORA NEAR 2 left out its loose clumps at Potato, 50 fewer: a tree's cost is not lowered by that)
    for (const [id, k] of Object.entries(kind)) assert.ok(tris(id, q) <= ref(k) * 1.03, `${id} ${q}: ${tris(id, q)} > ${k} ${ref(k)}`);          // (3%: a budget wobbles by a few triangles)
    assert.ok(tris('palm', q) <= [331, 673, 1607][['potato', 'normal', 'gaming'].indexOf(q)] * 1.03, `palm ${q}`);          // (the coconut palm no dearer for being held up again)
  }
});

test('the tumbleweed is green in summer and dries to straw late in the year, stems and all; the loose one is dry', () => {
  const tw = RECIPE.tumbleweed, late = inAutumn(tw, 1), rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const lum = (c) => { const [r, g, b] = rgb(c); return 0.3 * r + 0.59 * g + 0.11 * b; }, green = (c) => { const [r, g] = rgb(c); return g - r; };
  assert.ok(green(tw.leaf.b) > 0 && green(late.leaf.b) < green(tw.leaf.b), 'its leaves turn from green');
  assert.notEqual(late.wood.a, tw.wood.a); assert.ok(green(late.wood.b) < green(tw.wood.b), 'its stems turn with them');
  assert.ok(lum(late.leaf.b) > 150, 'straw, not dark');
  assert.equal(inAutumn(RECIPE.birch, 1).wood, RECIPE.birch.wood, 'a tree\'s bark does not change with the season');
  assert.equal(RECIPE.tumbleweedLoose.leaf.b, tw.leaf.autumn.b);
});

test('the shapes: a Joshua tree and a dragon tree are wider than a palm for their height, a fan palm a tall column, a tumbleweed a ball', () => {
  const span = (id) => { const p = growPlant(RECIPE[id], { quality: 'normal', ...quiet }); let w = 0; for (let i = 0; i < p.vertices; i++) w = Math.max(w, Math.hypot(p.position[i * 3], p.position[i * 3 + 2])); return { w: 2 * w, h: p.height }; };
  const d = span('dragonTree'), f = span('fanPalm'), t = span('tumbleweed'), j = span('joshuaTree');
  assert.ok(d.w > d.h * 0.9, `the dragon tree an umbrella: ${d.w.toFixed(1)} wide, ${d.h.toFixed(1)} tall`);
  assert.ok(f.h > f.w * 1.6, `the fan palm a column: ${f.w.toFixed(1)} wide, ${f.h.toFixed(1)} tall`);
  assert.ok(t.w > t.h * 0.8 && t.w < t.h * 2.2, `the tumbleweed round: ${t.w.toFixed(2)} wide, ${t.h.toFixed(2)} tall`);
  assert.ok(j.w > j.h * 0.5, `the Joshua tree branched wide: ${j.w.toFixed(1)} wide, ${j.h.toFixed(1)} tall`);
});

test('in the wind the fronds and the banana\'s leaves move far more than the Joshua tree and the dragon tree', () => {
  for (const id of ['fanPalm', 'banana', 'palm', 'bamboo']) for (const stiff of ['joshuaTree', 'dragonTree']) assert.ok(RECIPE[id].wind.sway >= RECIPE[stiff].wind.sway * 3 && RECIPE[id].wind.flutter >= RECIPE[stiff].wind.flutter * 3, `${id} vs ${stiff}`);
});

test('nothing floats, nothing through a flower: the new ones at the cheapest tier, the Map form, young and in seed (the rest of the sweep is rigs/flora-joins/sweep.mjs)', () => {
  for (const id of [...PALMS, 'palm']) for (const o of [{ quality: 'potato' }, { quality: 'map' }, { quality: 'normal', growth: 0.25 }, { quality: 'normal', bloom: 1.9 }]) {
    const c = joinCheck(RECIPE[id], o);
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${JSON.stringify(o)}`);
  }
});
