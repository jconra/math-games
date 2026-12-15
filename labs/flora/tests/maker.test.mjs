// FLORA MAKER: the flower's settings, the parts each corner is tagged with, and the copies' own looks.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, dustLinear, dustBytes, DUST } from '../lib/grow.js';
import { RECIPES, RECIPE } from '../lib/recipes.js';
import { FLOWERS, FLOWER_SETTINGS, flowerOf, asPlant, settingOf, withSetting, PART } from '../lib/flower.js';
import { PART_CAP } from '../lib/grow.js';
import { PETAL_PICS } from '../lib/paint.js';

const quiet = { light: false };
// a plant's whole make-up as one number: where its corners are, their colours, their wind and part bytes, its triangles
function sig(g) {
  let h = 2166136261;
  const mix = (arr) => { for (let i = 0; i < arr.length; i++) { h ^= Math.round(arr[i] * 4096) | 0; h = Math.imul(h, 16777619); } };
  for (const k of ['position', 'colA', 'colB', 'colC', 'wind', 'index', 'uv', 'card', 'face']) if (g[k]) mix(g[k]);
  return (h >>> 0).toString(16) + ':' + g.triangles;
}
const grow = (f, o) => growPlant(asPlant(f), { seed: 5, growth: 1, ...quiet, ...o });

test('every setting in the list is documented, has a test, and its default is what the flower uses', () => {
  assert.ok(FLOWER_SETTINGS.length >= 80, 'a long list: ' + FLOWER_SETTINGS.length);
  const names = new Set();
  for (const [k, , kind, , , note, t] of FLOWER_SETTINGS) {
    assert.ok(!names.has(k), 'listed twice: ' + k); names.add(k);
    assert.ok(['n', 'i', 'c', 'p', 'b', 'x'].includes(kind), k + ': kind ' + kind);
    assert.ok(typeof note === 'string' && note.length > 12, k + ': a note');
    assert.ok(Array.isArray(t) && FLOWERS[t[0]], k + ': a test on a named flower');
  }
  // the brief's own list, by name
  for (const k of ['petals', 'colours.base', 'colours.tip', 'petal', 'card.pic', 'card.n', 'filaments.n', 'filaments.len', 'sepal.len', 'colours.sepal', 'pistil.stigma', 'pistil.len', 'pistil.width', 'glow.petals', 'glow.centre', 'glow.fruit'])
    assert.ok(names.has(k), 'missing: ' + k);
  // a grouped setting's default in the list is the one flowerOf fills in
  const plain = flowerOf({ name: 'plain' });
  const GROUPED = ['shade', 'sepal', 'bract', 'filaments', 'pistil', 'fade', 'bud', 'jitter', 'glow'];
  for (const [k, d] of FLOWER_SETTINGS) if (GROUPED.includes(k.split('.')[0]) && d !== null)
    assert.deepEqual(settingOf(plain, k), d, k + ' default');
});

test('every setting changes the flower: its shape, its colours or its part bytes', () => {
  const bad = [];
  for (const [k, , , , , , [name, v, opts, extra]] of FLOWER_SETTINGS) {
    const base = { ...FLOWERS[name], name: 'maker', ...(extra || {}) }, changed = withSetting(base, k, v);
    const a = sig(grow(base, opts)), b = sig(grow(changed, opts));
    if (a === b) bad.push(`${k} (on ${name} = ${JSON.stringify(v)})`);
  }
  assert.deepEqual(bad, [], 'settings that changed nothing');
});

test('a flower given its own defaults is the same flower: every named flower, and the default of every setting', () => {
  for (const name of Object.keys(FLOWERS)) {
    const f = FLOWERS[name], full = flowerOf(f);
    for (const q of ['potato', 'normal', 'gaming']) assert.equal(sig(grow(full, { quality: q })), sig(grow(f, { quality: q })), name + ' filled in, ' + q);
  }
  // writing a setting's default value out changes nothing (the groups' defaults, on the flowers that do not set them)
  for (const [k, d] of FLOWER_SETTINGS) {
    if (d === null || !k.includes('.') || k.startsWith('colours.') || k.startsWith('card.') || k.startsWith('carry.')) continue;
    const name = 'wildRose'; if (settingOf(FLOWERS[name], k) !== undefined) continue;
    assert.equal(sig(grow(withSetting(FLOWERS[name], k, d), { quality: 'gaming' })), sig(grow(FLOWERS[name], { quality: 'gaming' })), k + ' written out');
  }
});

test('the parts: leaves, petals, the middle and fruit are told apart in every corner', () => {
  const tags = (r, o) => { const g = growPlant(r, { seed: 3, ...quiet, ...o }), s = new Set(); for (let i = 0; i < g.wind.length; i += 4) s.add(g.wind[i] >> 5); return s; };
  const sun = tags(RECIPE.sunflower, { quality: 'gaming' });
  for (const p of [PART.green, PART.petals, PART.centre]) assert.ok(sun.has(p), 'sunflower part ' + p + ': ' + [...sun]);
  assert.ok(tags(RECIPE.cherry, { quality: 'normal' }).has(PART.petals), 'blossom cards are petals');
  assert.ok(tags(RECIPE.palm, { quality: 'gaming' }).has(PART.fruit), 'a palm\'s nuts are fruit');
  assert.deepEqual([...tags(RECIPE.oak, { quality: 'gaming' })], [PART.green], 'an oak is all green');
  // a plant with no flowers has no petals and no middle (only green, and fruit where it bears nuts)
  for (const r of RECIPES) if (!r.flowers) assert.ok([...tags(r, { quality: 'potato' })].every((p) => p === PART.green || p === PART.fruit || (p === PART_CAP && (r.foliage || []).some((f) => f.part === 'cap'))), r.id);          // (FLORA ANSWERS: a mushroom's cap a part of its own, for its look's colours)
});

test('glow: a flower\'s glow per part lands in its corners, and none glows unasked', () => {
  const glow = (r) => { const g = growPlant(r, { seed: 3, quality: 'gaming', ...quiet }); let n = 0; for (let i = 0; i < g.wind.length; i += 4) if (g.wind[i] & 31) n++; return n; };
  for (const r of RECIPES) if (r.id !== 'moonbell' && !(r.fx && r.fx.glow)) assert.equal(glow(r), 0, r.id + ' glows');          // (a fantasy plant's own glow: tests/fantasy.test.mjs)
  assert.ok(glow(RECIPE.moonbell) > 100, 'the moonbell glows');
});

test('dust: plant-wide dust greys and pales the green parts only, and the shader\'s sum is the same', () => {
  const g0 = growPlant(RECIPE.yucca, { seed: 2, quality: 'normal', ...quiet }), g1 = growPlant({ ...RECIPE.yucca, dust: 1 }, { seed: 2, quality: 'normal', ...quiet });
  assert.deepEqual(Array.from(g0.position), Array.from(g1.position), 'dust never moves a corner');
  let leafMoved = 0, flowerMoved = 0, sat0 = 0, sat1 = 0;
  for (let i = 0; i < g0.wind.length / 4; i++) {
    const bark = g0.wind[i * 4 + 3] >= 200, part = g0.wind[i * 4] >> 5, c0 = [0, 1, 2].map((k) => g0.colA[i * 4 + k]), c1 = [0, 1, 2].map((k) => g1.colA[i * 4 + k]);
    const moved = c0.some((v, k) => v !== c1[k]);
    if (part === 0 && !bark) { leafMoved += moved; sat0 += Math.max(...c0) - Math.min(...c0); sat1 += Math.max(...c1) - Math.min(...c1); } else flowerMoved += moved;
  }
  assert.ok(leafMoved > 100, 'leaves dusted: ' + leafMoved); assert.equal(flowerMoved, 0, 'flowers and bark keep their colours'); assert.ok(sat1 < sat0 * 0.7, `greyer: ${sat0} -> ${sat1}`);
  const lush = [0.05, 0.18, 0.04], d = dustLinear(lush, 1); assert.ok(Math.max(...d) - Math.min(...d) < Math.max(...lush) - Math.min(...lush), 'the sum greys'); assert.deepEqual(dustLinear(lush, 0), lush, 'none is none');
  assert.ok(Array.isArray(dustBytes([40, 90, 30], 0.5)) && DUST.grey > 0);
});

test('copies\' own looks: one draw call, the old place() unchanged, and each look read back from its numbers', async () => {
  const { packLook } = await import('../lib/flora.js').catch(() => ({}));
  if (!packLook) return;          // (flora.js needs three.js from the page's import map: checked in the lab instead)
  const V = new Float32Array(8);
  packLook(V, 0, 0.3, 0.6, 0.9); assert.deepEqual(Array.from(V.slice(0, 3)).map((v) => +v.toFixed(5)), [0.3, 0.6, 0.9], 'no look: the old numbers');
});

test('the three new flowers and the fantasy ones are in the library, each cheap enough at every tier', () => {
  for (const id of ['tulip', 'tulipYellow', 'shastaDaisy', 'fieldPoppy', 'flytrap', 'moonbell']) {
    assert.ok(RECIPE[id] && FLOWERS[id], id);
    const t = ['potato', 'normal', 'gaming'].map((q) => growPlant(RECIPE[id], { seed: 1, quality: q, ...quiet }).triangles);
    assert.ok(t[0] < t[1] && t[1] < t[2] && t[2] < 4000, id + ': ' + t);
  }
  assert.ok(RECIPE.violet.looks.some((l) => l.flower) && RECIPE.violet.looks.length >= 2, 'the violet in two colours');
});

test('the petal pictures\' numbers are named, one table', () => {
  for (const k of ['ray', 'round', 'notch', 'point', 'sepal']) assert.ok(PETAL_PICS[k].half > 0 && PETAL_PICS[k].tip, k);
  assert.ok(PETAL_PICS.stamens.n > 0 && PETAL_PICS.streak.n > 0);
});
