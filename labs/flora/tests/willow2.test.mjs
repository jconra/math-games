// FLORA WILLOW 2: the weeping willow's great limbs arch smoothly at every tier, its Map form stands on its own wood, and
// its limbs move in the wind (the strands ride on them).
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnWood, growPlant, strandCheck, joinCheck } from '../lib/grow.js';
import { RECIPE } from '../lib/recipes.js';

const W = RECIPE.willow;
const turn = (a, b, c) => { const u = a.map((v, i) => b[i] - v), w = b.map((v, i) => c[i] - v), d = u.reduce((s, v, i) => s + v * w[i], 0) / Math.hypot(...u) / Math.hypot(...w); return Math.acos(Math.max(-1, Math.min(1, d))); };

test('no coat-hanger limbs: at Potato, Normal and Gaming every great limb is drawn in enough pieces, set where it bends, that no corner turns more than 50 degrees (main had 102 at Potato)', () => {
  for (const q of ['potato', 'normal', 'gaming']) {
    const L = drawnWood(W, { quality: q }).filter((w) => w.tag === 'limb');
    assert.ok(L.length >= 12, `${q}: many limbs all round (${L.length})`);
    for (const w of L) { assert.ok(w.pts.length - 1 >= 3, `${q}: a limb in ${w.pts.length - 1} pieces`); for (let i = 1; i + 1 < w.pts.length; i++) assert.ok(turn(w.pts[i - 1], w.pts[i], w.pts[i + 1]) < 50 * Math.PI / 180, `${q}: a corner of ${(turn(w.pts[i - 1], w.pts[i], w.pts[i + 1]) * 180 / Math.PI).toFixed(0)} degrees`); }
  }
});

test('the limbs spread all round: no quarter of the compass without a limb end, so the outline is one dome', () => {
  const L = drawnWood(W, { quality: 'normal' }).filter((w) => w.tag === 'limb'), quarters = new Set();
  for (const w of L) { const e = w.pts[w.pts.length - 1]; quarters.add(Math.floor(((Math.atan2(e[2], e[0]) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 2))); }
  assert.equal(quarters.size, 4);
});

test('the Map form: the leader is drawn under the limbs that grow from it, no higher than the highest of them, and no strand floats', () => {
  const wood = drawnWood(W, { quality: 'map' }), leader = wood.find((w) => w.tag === 'leader'), limbs = wood.filter((w) => w.tag === 'limb');
  assert.ok(leader && limbs.length >= 4, 'a leader and at least four limbs');
  const top = Math.max(...leader.pts.map((p) => p[1])), feet = Math.max(...limbs.map((w) => w.pts[0][1]));
  assert.ok(top <= feet + 0.8, `the leader ends at ${top.toFixed(2)} m, the highest limb's foot at ${feet.toFixed(2)} m`);
  const j = joinCheck(W, { quality: 'map' }); assert.equal(Object.keys(j.over).length, 0, JSON.stringify(j.over));
  assert.ok(growPlant(W, { quality: 'map' }).triangles <= 100);
});

test('cost: Potato no more than a tenth over the 598 triangles it was, Normal as it was; strands still hang from drawn wood at every tier and age', () => {
  assert.ok(growPlant(W, { quality: 'potato' }).triangles <= 660);
  assert.ok(Math.abs(growPlant(W, { quality: 'normal' }).triangles - 2150) <= 10);
  for (const q of ['potato', 'normal', 'gaming']) for (const g of [0.2, 0.5, 1]) assert.equal(strandCheck(W, q, 1, g).floating, 0, `${q} at ${g}`);
});

test('the limbs move in the wind: a great limb\'s tip leans and sways (the strands ride on it), far more than the trunk', () => {
  const p = growPlant(W, { quality: 'gaming' }), pos = p.position, A = p.bendA, B = p.bendB, wd = p.wind; let tipLean = 0, tipSway = 0, trunkLean = 0;
  // (wood corners: the highest lean among the wood high in the crown and far out; the trunk's low down. On main the limbs
  // leaned 0.97 and swayed 0.51 by this measure: a few centimetres in a breeze)
  for (let i = 0; i < p.vertices; i++) {
    if (wd[i * 4 + 3] < 200) continue;          // (wood only)
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], r = Math.hypot(x, z), lean = A[i * 4 + 3], sway = Math.hypot(A[i * 4], A[i * 4 + 1], A[i * 4 + 2], B[i * 4], B[i * 4 + 1], B[i * 4 + 2]);
    if (r < 0.6 && y < 3) trunkLean = Math.max(trunkLean, lean);
    if (r > 4 && y > 4) { tipLean = Math.max(tipLean, lean); tipSway = Math.max(tipSway, sway); }
  }
  assert.ok(tipLean > 2, `limb ends lean ${tipLean.toFixed(2)} m per unit of lean`);
  assert.ok(tipLean > trunkLean * 20, 'far more than the trunk');
  assert.ok(tipSway > 2, `and sway of their own (${tipSway.toFixed(2)})`);
});
