// FLORA NEAR: the cheapest (Potato) forms of nine trees made to read as the same tree as their Normal form up close, by a
// Potato-only change of recipe (`tierForms.potato`); the tropical pitcher plant's oblique mouths and hanging pitchers; and
// the trumpet pitchers (Sarracenia) in two looks.
//   nice -n 10 node --test labs/flora/tests/near.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, partsOf, woodOf, joinCheck, rgb } from '../lib/grow.js';
import { RECIPE, RECIPES } from '../lib/recipes.js';

const NEAR = ['spruce', 'fir', 'scotsPine', 'bristlecone', 'birch', 'hazel', 'mangrove', 'bamboo', 'lanternTree'];
const same = (a, b) => a.triangles === b.triangles && a.position.length === b.position.length && a.position.every((x, i) => x === b.position[i]) && a.colA.every((x, i) => x === b.colA[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test('the nine near fixes change the Potato form only: Normal, Gaming, a triangle count and the Map form grow exactly as without them', () => {
  for (const id of NEAR) {
    const r = RECIPE[id], bare = { ...r, tierForms: null };
    assert.ok(r.tierForms && r.tierForms.potato, id + ' has a Potato form');
    for (const o of [{ quality: 'normal', seed: 3 }, { quality: 'gaming', seed: 2 }, { triangles: 300, seed: 1 }, { quality: 'map', seed: 1 }]) assert.ok(same(growPlant(r, o), growPlant(bare, o)), `${id} ${JSON.stringify(o)} unchanged`);
    assert.ok(!same(growPlant(r, { quality: 'potato', seed: 3 }), growPlant(bare, { quality: 'potato', seed: 3 })), id + ': its Potato form is changed');
  }
  const NEAR2 = ['redbud', 'japaneseMaple', 'japaneseMapleGreen', 'pinyon', 'lilac', 'lilacWhite', 'rhododendron', 'cottonwood', 'baobab'];          // (FLORA NEAR 2's, tests/near2.test.mjs)
  const NEAR3 = ['willow'];          // (FLORA NEAR 3's, tests/near3.test.mjs)
  for (const r of RECIPES) if (!NEAR.includes(r.id) && !NEAR2.includes(r.id) && !NEAR3.includes(r.id)) assert.equal(r.tierForms?.potato, undefined, r.id + ' keeps its old Potato form');
});

test('each fixed Potato form: nothing off what carries it, and within its budget (birch, hazel, bamboo a little over, said in the report)', () => {
  const over = { birch: 1.1, hazel: 1.1, bamboo: 1.1 };
  for (const id of NEAR) {
    const r = RECIPE[id];
    for (const seed of [1, 3]) {
      const c = joinCheck(r, { quality: 'potato', seed }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} seed ${seed}: a part off what carries it`);
      const t = growPlant(r, { quality: 'potato', seed }).triangles, was = growPlant({ ...r, tierForms: null }, { quality: 'potato', seed }).triangles;
      assert.ok(t <= was * (over[id] ?? 1.02), `${id} seed ${seed}: ${t} triangles, its old Potato form ${was}`);
    }
  }
});

test('the tropical pitcher plant: each mouth an oblique oval rising toward the lid at its back', () => {
  const r = RECIPE.pitcherPlant;
  for (const seed of [1, 2, 3]) {
    const V = partsOf(r, { seed }).vessels, p = growPlant(r, { quality: 'normal', seed });
    assert.equal(p.mouths.length, V.length, 'a mouth for each pitcher');
    p.mouths.forEach((m, i) => {
      const v = V[i], back = v.back, tilt = Math.acos(Math.min(1, dot(m.up, v.U)));
      assert.ok(tilt > 0.35 && tilt < 0.9, `seed ${seed}: mouth ${i} leans ${(tilt * 57.3).toFixed(0)} degrees (a flat ring leans 0)`);
      assert.ok(dot(m.up, back) < dot(v.U, back) - 0.2, `seed ${seed}: mouth ${i} faces away from its lid's hinge, so its back rim is the high side`);
    });
  }
});

test('the tropical pitcher plant: every pitcher hangs from its own tendril, which curls down under its foot and up into it; nothing under it to the ground', () => {
  const r = RECIPE.pitcherPlant;
  for (const seed of [1, 2, 3, 4, 5]) {
    const F = partsOf(r, { seed }), V = F.vessels;
    for (const v of V) {
      const T = v.host.pts, end = T[T.length - 1], foot = v.p;
      assert.ok(foot[1] >= 0.025, `seed ${seed}: a pitcher's foot ${(foot[1] * 100).toFixed(1)} cm off the ground: it hangs, never stands`);
      assert.ok(Math.hypot(end[0] - foot[0], end[1] - foot[1], end[2] - foot[2]) < v.h * 0.06, `seed ${seed}: its tendril ends in its foot`);
      const low = Math.min(...T.slice(Math.floor(T.length / 2)).map((q) => q[1]));
      assert.ok(low < end[1] - 0.002 && low > 0.005, `seed ${seed}: the tendril dips under the foot and comes up into it, clear of the ground`);
      const belly = v.r * Math.max(...v.prof.map((q) => q[0]));
      for (const v2 of V) if (v2 !== v) { const q = v2.host.pts; for (const s of q) if (s[1] < foot[1] - 0.005) assert.ok(Math.hypot(s[0] - foot[0], s[2] - foot[2]) > belly * 0.6, `seed ${seed}: another pitcher's tendril under this pitcher`); }
      for (const v2 of V) if (v2 !== v) for (const s of v2.host.pts) if (s[1] >= foot[1] && s[1] < foot[1] + v.h) assert.ok(Math.hypot(s[0] - foot[0], s[2] - foot[2]) > belly * 0.75, `seed ${seed}: another pitcher's tendril through this pitcher`);
    }
  }
});

test('the tropical pitcher plant: a tendril with no pitcher is a short curl at its leaf tip, not a thread hanging down', () => {
  const r = RECIPE.pitcherPlant, rule = r.foliage.find((f) => f.type === 'vessels');
  assert.ok(rule.bareCurl && rule.hangOnly && rule.slant, 'the recipe asks for all three');
  for (const seed of [1, 2, 3, 4, 5]) {
    const S = growPlant(r, { quality: 'normal', seed }).size, feet = partsOf(r, { seed }).vessels.map((v) => v.p.map((x) => x * S)), T = woodOf(r, { seed }).filter((a) => a.tag === 'tendril');
    let bare = 0;
    for (const t of T) {
      const e = t.pts[t.pts.length - 1]; if (feet.some((f) => Math.hypot(f[0] - e[0], f[1] - e[1], f[2] - e[2]) < 0.02)) continue;
      bare++; const drop = t.pts[0][1] - Math.min(...t.pts.map((q) => q[1]));
      assert.ok(drop < 0.04, `seed ${seed}: a bare tendril hangs ${(drop * 100).toFixed(1)} cm (it should curl within a few)`);
    }
    assert.ok(bare > 0, `seed ${seed}: some tendrils carry no pitcher`);
  }
});

test('the trumpet pitchers: two looks in the waterside group, upright trumpets straight out of the ground with a hood, real size', () => {
  for (const id of ['sarracenia', 'sarraceniaWhite']) {
    const r = RECIPE[id]; assert.ok(r, id); assert.equal(r.family, 'Water and waterside', id);
    for (const seed of [1, 2, 3]) {
      const V = partsOf(r, { seed }).vessels, p = growPlant(r, { quality: 'normal', seed });
      assert.ok(V.length >= 7, `${id} seed ${seed}: a clump (${V.length})`);
      const big = V.filter((v) => v.open > 0.9); assert.ok(big.length >= 4, 'several grown');
      for (const v of big) { assert.ok(v.h * p.size > 0.5 && v.h * p.size < 1.0, `${id}: a grown trumpet ${(v.h * p.size * 100).toFixed(0)} cm`); assert.ok(v.U[1] > 0.95, 'upright'); assert.ok(v.p[1] <= 0.01, 'straight out of the ground'); assert.ok(v.lid, 'a hood'); assert.ok(v.r / v.h < 0.12, 'narrow'); }
      assert.equal(p.mouths.length, V.length, 'each mouth told to the game');
      for (const m of p.mouths) assert.ok(Math.acos(m.up[1]) > 0.3, 'an oblique mouth');
      for (const q of ['potato', 'normal', 'gaming']) { const t = growPlant(r, { quality: q, seed }).triangles; assert.ok(t <= r.quality[q] * 1.05, `${id} ${q}: ${t}`); const c = joinCheck(r, { quality: q, seed }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${q} seed ${seed}: a part off what carries it`); }
    }
  }
  const [yr, yg, yb] = rgb(RECIPE.sarracenia.leaf.b); assert.ok(yr > yb * 1.5 && yg > yb * 1.5, 'the yellow one yellow-green');
  const W = RECIPE.sarraceniaWhite.foliage[0].skin; assert.ok(rgb(W.a).every((c) => c > 200), 'the other white at the top'); assert.ok(rgb(W.vein)[0] > rgb(W.vein)[1] * 2, 'veined red');
});

test('the giant fantasy pitcher is not touched', () => {
  const r = RECIPE.pitcherGiant, f = r.foliage.find((x) => x.type === 'vessels');
  assert.equal(f.slant, undefined); assert.equal(f.skin, undefined); assert.equal(f.hangOnly, undefined); assert.equal(r.tierForms, undefined);
});

test('the tropical pitcher plant: a tendril, its curl and its pitcher are drawn only with their own leaf; most leaves kept', () => {
  const r = RECIPE.pitcherPlant;
  for (const quality of ['potato', 'normal', 'gaming']) for (const seed of [1, 2, 3, 4, 5]) {
    const c = joinCheck(r, { quality, seed, wind: false });
    assert.equal(c.offLeaf, 0, `${quality} seed ${seed}: ${JSON.stringify(c.offLeafParts)} hangs from a leaf that is not drawn`);
    assert.ok(c.triangles <= r.quality[quality] * (seed === 1 ? 1.05 : 1.4), `${quality} seed ${seed}: ${c.triangles} triangles`);          // (some seeds' least is above the budget, as on main: seed 4 drew 1222 at Potato there)
  }
  // (the check finds the fault: the same plant with its tendrils not tied to their leaves)
  const loose = { ...r, axes: r.axes.map((a) => (a.tag === 'tendril' ? { ...a, withLeaf: false } : a)) };
  assert.ok([1, 2].some((seed) => joinCheck(loose, { quality: 'potato', seed, wind: false }).offLeaf > 0), 'the check sees a tendril on a leaf that is not drawn');
});

