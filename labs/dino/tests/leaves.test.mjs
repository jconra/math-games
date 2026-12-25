// DINO VIEW 2: the island's own leaf colours (leaves.js). The game's maker asked for "darker greens for jungle leaves,
// and less pale/yellow colors": every kind the island grows has its own colours; their light side is a leaf green, no
// yellower than the palms', carrying less colour and less light than the library's; the shade side deeper and bluer; the
// library's own recipes are left as they were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ISLAND_LEAVES, islandRecipes } from '../leaves.js';
import { RECIPE } from '../../flora/lib/recipes.js?v=49';
import { loadLand } from '../../ecosystem-rt/island.js';
import { KINDS } from '../jungle.js';

// (the island's own variations, kinds.js, by the library kind each is made from)
const FROM = { fig: 'banyan', crown: 'roundCrown', tall: 'roundCrown', tallDark: 'roundCrown', tallIvy: 'roundCrown', figBush: 'hazel', palmTall: 'palm', longGrass: 'grassWall', berry: 'hazel', berryBare: 'hazel' };

const LAND = fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url));
// CIELAB lightness, strength of colour and hue (degrees) of an sRGB hex colour
function lab(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const x = (0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.95047, y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], z = (0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), a = 500 * (f(x) - f(y)), b = 200 * (f(y) - f(z));
  return { L: 116 * f(y) - 16, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

test('every kind of plant on the island has its own leaf colours', async () => {
  const L = await loadLand('dino-island-seed7', LAND), kinds = L.header.treeKinds;
  assert.ok(kinds.length >= 5);
  const R = islandRecipes(kinds);
  for (const k of KINDS) assert.ok(ISLAND_LEAVES[k], k + ' has no island colours');
  for (const k of kinds) { assert.ok(ISLAND_LEAVES[k], k + ' has no island colours'); assert.equal(R[k].leaf.a, ISLAND_LEAVES[k].a); assert.equal(R[k].leaf.b, ISLAND_LEAVES[k].b); }
});

test('the light side is a leaf green with less colour and light than the library\'s; the shade side darker and bluer', () => {
  for (const [k, c] of Object.entries(ISLAND_LEAVES)) {
    const a = lab(c.a), b = lab(c.b), lib = lab(RECIPE[FROM[k] || k].leaf.b);
    assert.ok(b.h >= 112 && b.h <= 135, `${k}: light side hue ${b.h.toFixed(0)}`);
    assert.ok(b.C <= Math.max(lib.C * 0.8, 20) + 1, `${k}: light side strength ${b.C.toFixed(0)} against the library's ${lib.C.toFixed(0)}`);
    assert.ok(b.L <= lib.L + 3, `${k}: light side lighter than the library's`);
    assert.ok(a.L < b.L && a.h > b.h && a.h <= 145, `${k}: shade side ${a.L.toFixed(0)} ${a.h.toFixed(0)}`);
  }
  // (the two the maker's words were mostly about: the beech's pale yellow-olive and the hazel's bright lime)
  assert.ok(lab(ISLAND_LEAVES.beech.b).C < lab(RECIPE.beech.leaf.b).C * 0.7 && lab(ISLAND_LEAVES.beech.b).L < lab(RECIPE.beech.leaf.b).L - 15 && lab(ISLAND_LEAVES.beech.b).h > lab(RECIPE.beech.leaf.b).h + 5);
  assert.ok(lab(ISLAND_LEAVES.hazel.b).C < lab(RECIPE.hazel.leaf.b).C * 0.6);
});

test('the library\'s own recipes are untouched; the rest of a recipe is kept', () => {
  const before = JSON.stringify(RECIPE.beech.leaf), R = islandRecipes(['beech', 'oak', 'birch']);
  assert.equal(JSON.stringify(RECIPE.beech.leaf), before);
  assert.notEqual(R.beech, RECIPE.beech);
  assert.equal(R.beech.axes, RECIPE.beech.axes);
  assert.equal(R.beech.leaf.c, RECIPE.beech.leaf.c);
  assert.equal(R.birch, undefined);          // (a kind with no island colours: the library's own recipe is used)
});
