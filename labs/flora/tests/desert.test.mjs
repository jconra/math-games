// FLORA DESERT: the trunked yucca and the desert plants from the Plant list, and the rules they brought: flat stems (a
// cactus pad), leaves that come and go with the season (the ocotillo's), a flower pole far over the plant (the agave's),
// and each costing no more than its kind already did.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, joinCheck, leafShareAt } from '../lib/grow.js';
import { RECIPE, outOfBloom } from '../lib/recipes.js';
import { BARKS, BARK_SLOTS } from '../lib/cells.js';

const quiet = { light: false };
const DESERT = ['yuccaCane', 'redYucca', 'pricklyPear', 'barrelCactus', 'cholla', 'ocotillo', 'agave', 'creosote', 'rabbitbrush'];
const tris = (id, q, o = {}) => growPlant(o.rest ? outOfBloom(RECIPE[id]) : RECIPE[id], { quality: q, ...quiet }).triangles;

test('the nine are in the library, in the Desert group', () => {
  for (const id of DESERT) assert.equal(RECIPE[id]?.family, 'Desert', id);
});

test('each costs no more than its kind: a cactus the saguaro, a shrub the sagebrush, the trunked yucca the palm, a rosette the yucca (out of flower)', () => {
  const kind = { pricklyPear: 'saguaro', barrelCactus: 'saguaro', cholla: 'saguaro', ocotillo: 'sagebrush', creosote: 'sagebrush', rabbitbrush: 'sagebrush', yuccaCane: 'palm' };
  for (const q of ['potato', 'normal', 'gaming']) {
    for (const [id, k] of Object.entries(kind)) assert.ok(tris(id, q) <= tris(k, q) * 1.03, `${id} ${q}: ${tris(id, q)} > ${k} ${tris(k, q)}`);          // (3%: a budget wobbles by a few triangles)
    for (const id of ['redYucca', 'agave']) assert.ok(tris(id, q, { rest: true }) <= Math.max(tris('yucca', q), tris('cycad', q)) * 1.1, `${id} ${q}`);          // (the agave a big rosette: under the cycad's)
  }
});

test('a flat stem is flat: a prickly pear pad is far wider than it is thick, with its broad faces drawn at every tier', () => {
  for (const q of ['potato', 'normal', 'gaming']) {
    const p = growPlant(outOfBloom({ ...RECIPE.pricklyPear, axes: RECIPE.pricklyPear.axes.filter((a) => a.tag === 'pad0').map((a) => ({ ...a, n: 1, lean: 0, out: 0 })) }), { quality: q, ...quiet });
    const across = (a) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < p.vertices; i++) { const v = p.position[i * 3] * Math.cos(a) + p.position[i * 3 + 2] * Math.sin(a); lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo; };
    const spans = Array.from({ length: 36 }, (_, k) => across(k / 36 * Math.PI)), wide = Math.max(...spans), thin = Math.min(...spans);          // (seen from above, its widest and its thinnest, whichever way it faces)
    assert.ok(thin < wide * 0.35 && thin > wide * 0.08, `${q}: ${thin.toFixed(3)} thick, ${wide.toFixed(3)} wide`);
  }
});

test('the ocotillo\'s leaves come with the rain: in leaf in flower (the lab\'s own season), bare in the dry as the flowers fade, in leaf again after rain', () => {
  assert.equal(leafShareAt(RECIPE.ocotillo, 1), 1); assert.equal(leafShareAt(RECIPE.ocotillo, 1.45), 0); assert.equal(leafShareAt(RECIPE.ocotillo, 1.85), 1); assert.equal(leafShareAt(RECIPE.ocotillo, 0.3), 1);
  const leaves = (b, q = 'normal') => growPlant(RECIPE.ocotillo, { quality: q, bloom: b, ...quiet }).stats.parts.strands || 0;          // (CHOLLA OCOTILLO: its leaves a strip up each cane)
  for (const q of ['potato', 'normal', 'gaming']) assert.ok(leaves(1, q) > 0 && leaves(1.85, q) > 0 && leaves(1.45, q) === 0, `${q}: ${leaves(1, q)} ${leaves(1.85, q)} ${leaves(1.45, q)}`);
  assert.ok(growPlant(RECIPE.ocotillo, { quality: 'map', ...quiet }).triangles <= 110);
});

test('the agave\'s pole towers over its rosette, and out of flower it is the rosette alone', () => {
  const inFlower = growPlant(RECIPE.agave, { quality: 'normal', ...quiet }).height, out = growPlant(outOfBloom(RECIPE.agave), { quality: 'normal', ...quiet }).height;
  assert.ok(inFlower > out * 2.5, `${inFlower.toFixed(2)} vs ${out.toFixed(2)}`);
  assert.ok(RECIPE.agave.towers && RECIPE.agave.bloomShare <= 0.2);
});

test('the cactus skins are on the bark sheet, inside its slots', () => {
  for (const b of ['pad', 'cholla', 'barrel']) assert.ok(BARKS.includes(b), b);
  assert.ok(BARKS.length <= BARK_SLOTS);
});

test('nothing floats, nothing through a flower: the nine at the cheapest tier, the Map form, young and in seed (the rest of the sweep is rigs/flora-joins/sweep.mjs)', () => {
  for (const id of DESERT) for (const o of [{ quality: 'potato' }, { quality: 'map' }, { quality: 'normal', growth: 0.25 }, { quality: 'normal', bloom: 1.9 }]) {
    const c = joinCheck(RECIPE[id], o);
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${JSON.stringify(o)}`);
  }
});
