// FLORA FLOWERS 2 FIX: the tiger lily and the regal lily on a leafy stem, their heads hung from arched stalks; a flower
// stalk that hooks over at its tip (a bluebell's, a bleeding heart's sprays); and the foxglove's cheapest spire kept as
// open bells set evenly up it.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, headsOf, joinCheck } from '../lib/grow.js';
import { RECIPE } from '../lib/recipes.js';
import { FLOWERS } from '../lib/flower.js';
import { HEADS5 } from '../lib/cells.js';

const quiet = { light: false };
const tris = (r, q, o = {}) => growPlant(r, { quality: q, ...quiet, ...o }).triangles;
const withStalk = (id, o) => ({ ...RECIPE[id], axes: RECIPE[id].axes.map((a) => (a.tag === 'stalk' ? { ...a, ...o } : a)) });

test('the tiger lily\'s heads hang face down from arched stalks; the regal lily\'s are held out level or a little down', () => {
  assert.ok(FLOWERS.tigerLily.carry.arch > 0 && FLOWERS.regalLily.carry.arch > 0, 'both on arched stalks');
  for (const seed of [1, 2, 3]) {
    const t = headsOf(RECIPE.tigerLily, seed), r = headsOf(RECIPE.regalLily, seed);
    assert.ok(t.filter((h) => h.d[1] < -0.85).length >= t.length * 0.8, 'tiger lily heads hang: ' + t.map((h) => h.d[1].toFixed(2)));
    assert.ok(r.every((h) => h.d[1] < 0.1 && h.d[1] > -0.7), 'regal lily trumpets held out: ' + r.map((h) => h.d[1].toFixed(2)));
    for (const h of t) assert.ok(Math.hypot(h.p[0], h.p[2]) > 0.05, 'each tiger lily head hung well out from the stems');
  }
});

test('a lily is a leafy stem from the first year: no leaves on the ground, a short leafy shoot when young', () => {
  for (const id of ['tigerLily', 'regalLily']) {
    const r = RECIPE[id], ground = r.foliage.find((f) => f.on === 'crown'), stem = r.foliage.find((f) => f.on === 'stalk');
    assert.equal(ground.n, 0, id + ': no rosette');
    assert.ok(stem.n >= 38 && stem.sizeRamp && stem.sizeRamp[0] > stem.sizeRamp[1], id + ': many stem leaves, longer low down');
    const young = growPlant(r, { quality: 'normal', growth: 0.1, ...quiet });
    assert.ok(young.stats.parts.foliage > 0 && young.stats.parts.wood > 0, id + ': the young one is a stem with leaves');
    assert.ok(young.height < r.height * 0.5, id + ': and short');
  }
});

test('the tiger lily\'s pictures: from the side as it hangs, and the ball from above, in the page-two cell', () => {
  assert.ok(HEADS5.turkSide && HEADS5.turkTop);
  assert.equal(FLOWERS.tigerLily.hang.side, 'turkSide');
  const [a, b, c, e] = HEADS5.turkSide; for (const [k, q] of Object.entries(HEADS5)) if (k !== 'turkSide') assert.ok(q[1] <= a || q[0] >= b || q[3] <= c || q[2] >= e, 'turkSide overlaps ' + k);
});

test('a hooked stalk: straight below, arched over at its tip, even a stalk that starts straight up', () => {
  const hy = (r) => { const h = headsOf(r, 1); return h.reduce((s, x) => s + x.p[1], 0) / h.length; }, hr = (r) => Math.min(...headsOf(r, 1).map((x) => Math.hypot(x.p[0], x.p[2])));
  // (the bluebell's bells hang lower and further out than on its stalks with no hook)
  const flat = withStalk('bluebell', { sagPow: 0, sag: 0.55 });
  const hmean = (r) => { const h = headsOf(r, 1); return h.reduce((s, x) => s + Math.hypot(x.p[0], x.p[2]), 0) / h.length; };
  assert.ok(hy(RECIPE.bluebell) < hy(flat) * 0.95 && hmean(RECIPE.bluebell) > hmean(flat) * 1.5, 'bluebell hooked');
  // (every bleeding heart spray arches out: no hearts stacked up the middle)
  assert.ok(hr(RECIPE.bleedingHeart) > 0.12, 'bleeding heart sprays all arch out: ' + hr(RECIPE.bleedingHeart));
  // (a stalk that starts straight up still hooks over: its heads end up out to one side)
  const hm = (r) => { const h = headsOf(r, 1); return h.reduce((s, x) => s + Math.hypot(x.p[0], x.p[2]), 0) / h.length; }, up = withStalk('bluebell', { out: [0, 0], ring: 0.001 }), upFlat = withStalk('bluebell', { out: [0, 0], ring: 0.001, sagPow: 0, sag: 0.55 });
  assert.ok(hm(up) > hm(upFlat) * 2, 'an upright stalk hooks over too: ' + hm(up) + ' against ' + hm(upFlat));
  // (and a stalk with no hook asked for grows exactly as before)
  assert.equal(tris(withStalk('bluebell', { sagPow: undefined }), 'normal'), tris(withStalk('bluebell', { sagPow: 0 }), 'normal'));
});

test('the foxglove\'s cheapest spire is a dozen open bells set up the spike, inside the lupine\'s cost', () => {
  for (const id of ['foxglove', 'foxgloveWhite']) {
    const t = tris(RECIPE[id], 'potato'), off = { ...RECIPE[id], flowers: { ...RECIPE[id].flowers, flower: { ...FLOWERS[RECIPE[id].flowers.flower], openFirst: false } } };
    assert.ok(t <= tris(RECIPE.lupine, 'potato'), id + ' ' + t);
    assert.ok(tris(off, 'normal') === tris(RECIPE[id], 'normal') && tris(off, 'gaming') === tris(RECIPE[id], 'gaming'), id + ': the higher tiers as they were');
    const c = joinCheck(RECIPE[id], { quality: 'potato' }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, id + ' joins');
  }
});

test('every join holds on the changed plants at every tier, young, in bud and over', () => {
  for (const id of ['tigerLily', 'regalLily', 'bluebell', 'bleedingHeart', 'foxglove']) for (const o of [{ quality: 'potato' }, { quality: 'normal' }, { quality: 'gaming' }, { quality: 'normal', growth: 0.1 }, { quality: 'normal', growth: 0.3 }, { quality: 'gaming', bloom: 0.4 }, { quality: 'normal', bloom: 1.9 }]) {
    const c = joinCheck(RECIPE[id], o);
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${JSON.stringify(o)}`);
  }
});
