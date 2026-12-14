// FLORA FANTASY 2 FIX: four of the second fantasy round's plants remade: the mushroom tree's grown cap a thick round
// dome with a rolled rim and gills that glow a calm blue-white (no lime); the sky-reed's umbrella a smooth skin pointed
// at each rib and dipping between; the coral bush's branches round, knobbly and blunt from a fused foot, with polyps
// that are rosettes of short tentacles all along the upper branches; the crystal shrub's crystals in clusters.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, partsOf, rgb } from '../lib/grow.js';
import { RECIPE } from '../lib/recipes.js';

// (a colour's hue in degrees and its saturation, 0..1)
const hsv = (hex) => { const [r, g, b] = rgb(hex).map((v) => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), c = M - m; let h = 0;
  if (c > 0) h = M === r ? ((g - b) / c) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4; return { h: (h * 60 + 360) % 360, s: M ? c / M : 0, v: M }; };
const lime = (hex) => { const { h, s } = hsv(hex); return h > 55 && h < 150 && s > 0.25; };

test('mushroom tree: no lime in its gills by day or in their glow at night', () => {
  const r = RECIPE.mushroomTree;
  assert.ok(!lime(r.fx.glowColour), 'glow ' + r.fx.glowColour);
  for (const f of r.foliage) for (const c of [f.gills.a, f.gills.b, f.underside.a, f.underside.b]) assert.ok(!lime(c), 'gills ' + c);
});

test('mushroom tree: each grown cap a thick dome, round in outline, its rim rolled under', () => {
  for (const f of RECIPE.mushroomTree.foliage) {
    assert.ok(!f.ribs && f.lobes && f.wavy <= 0.1, 'soft lobes, no star points');
    const top = f.top, under = f.under, rimR = top[0][0], widest = Math.max(...top.map((q) => q[0]));
    assert.ok(widest > rimR + 0.03 && top[1][1] > top[0][1], 'the cap is widest a little above its rim edge: the rim curls under');
    const mid = (P, x) => { for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]]; if ((a[0] - x) * (b[0] - x) <= 0) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); } return null; };
    assert.ok(mid(top, 0.5) - mid(under, 0.5) > 0.6, 'thick half-way out: ' + (mid(top, 0.5) - mid(under, 0.5)).toFixed(2));
    assert.ok(Math.max(...top.map((q) => q[1])) - top[0][1] > 0.85, 'domed, not flat');
    assert.equal(top.length, f.youngTop.length, 'grows from the button point by point');
  }
  // the grown plant is a bit taller than at 0.85 and the cap never jumps as it opens
  let last = 0; for (let g = 0.4; g <= 1.0001; g += 0.05) { const h = growPlant(RECIPE.mushroomTree, { quality: 'normal', growth: g, seed: 1 }).height; assert.ok(h >= last - 0.05 && (last === 0 || h - last < 0.9), 'g ' + g.toFixed(2) + ': ' + h.toFixed(2)); last = h; }
});

test('sky-reed: a smooth skin, a point on every rib and a dip between, ribs that glow and a skin that does not', () => {
  const r = RECIPE.skyReed, f = r.foliage[0];
  assert.notEqual(f.bark, 'smooth', 'no grain'); assert.equal(f.ribShape, 'point'); assert.ok(f.ribSides[0] >= 2, 'at least two corners to a rib');
  assert.ok(f.underside.noSkin, 'one thin skin, seen from both sides');
  assert.ok(!r.fx.glow.some((g) => g.what === 'dome'), 'the skin does not glow');
  for (const seed of [1, 2]) for (const d of partsOf(r, { seed }).domes) assert.equal(d.ribShape, 'point');
});

test('coral bush: round knobbly branches from a fused foot, polyps all along the upper branches as rosettes', () => {
  for (const id of ['coralBush', 'coralBushBlue']) {
    const r = RECIPE[id];
    for (const a of r.axes) { assert.ok((a.minSides ?? 0) >= 5, id + ' ' + a.tag + ': round at every tier'); assert.ok(a.knobs > 0, id + ' ' + a.tag + ': knobbly'); assert.ok(a.cap, id + ' ' + a.tag + ': rounded tip'); }
    for (const seed of [1, 2, 3]) {
      const F = partsOf(r, { seed }), foot = F.domes.filter((d) => !d.ax), polyps = F.domes.filter((d) => d.rosette);
      assert.equal(foot.length, 1, id + ': one fused foot');
      assert.equal(polyps.length, F.domes.length - 1, id + ': every other dome a polyp rosette');
      const tips = new Set(polyps.filter((d) => d.t === 1).map((d) => d.ax)), along = polyps.filter((d) => d.t < 0.99);
      assert.ok(along.length > tips.size * 1.5, id + ' seed ' + seed + ': polyps along the branches (' + along.length + '), not only on the ' + tips.size + ' tips');
    }
  }
});

test('crystal shrub: crystals in clusters of two to four from one foot', () => {
  for (const seed of [1, 2]) {
    const C = partsOf(RECIPE.crystalShrub, { seed }).crystals, groups = new Map();
    for (const c of C) { const k = c.ax.id + ':' + c.t.toFixed(6); groups.set(k, (groups.get(k) || 0) + 1); }
    const sizes = [...groups.values()];
    assert.ok(sizes.every((n) => n >= 2 && n <= 4), 'cluster sizes ' + sizes.join(','));
    assert.ok(C.filter((c) => c.flat > 0.85).length > C.length * 0.3, 'many of them round six-sided columns');
  }
});
