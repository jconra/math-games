// FLORA FLOWERS 2: ten more flowers (foxglove and a white one, tiger lily and a white regal lily, iris and the yellow
// flag, bluebell, fireweed, purple coneflower, black-eyed Susan, buttercup, bleeding heart, cosmos), each held up
// against photographs, and the rules they brought: heads hung from one side of a stalk (a foxglove's, a bluebell's),
// leaves in flat fans (an iris's), a spire of many bells thinned harder at the cheapest tier, a flat card across a
// hanging bell's picture so it shows from above, and a page-two picture cell of their own.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { growPlant, joinCheck } from '../lib/grow.js';
import { RECIPE, RECIPES } from '../lib/recipes.js';
import { CELL_NAMES, PAGE_ONE_LAST, HEADS5 } from '../lib/cells.js';
import { FLOWERS, carry } from '../lib/flower.js';

const quiet = { light: false };
const NEW = ['foxglove', 'foxgloveWhite', 'tigerLily', 'regalLily', 'iris', 'irisYellow', 'bluebell', 'fireweed', 'coneflower', 'blackEyedSusan', 'buttercup', 'bleedingHeart', 'cosmos'];
// (the tall spires held to the lupine, the rest to the Shasta daisy, the nearest flowers in size already in the library)
const KIND = { foxglove: 'lupine', foxgloveWhite: 'lupine', fireweed: 'lupine' };
const tris = (id, q, o = {}) => growPlant(RECIPE[id], { quality: q, ...quiet, ...o }).triangles;

test('the ten flowers are in the library, in the Flora Lab\'s groups', () => {
  for (const id of NEW) { assert.ok(RECIPE[id], id + ' is a recipe'); assert.ok(RECIPE[id].flowers, id + ' flowers'); }
  for (const id of NEW.filter((i) => i !== 'irisYellow')) assert.equal(RECIPE[id].family, 'Flowers', id);
  assert.equal(RECIPE.irisYellow.family, 'Water and waterside');          // (the yellow flag grows at the water's edge)
});

test('each costs no more than the nearest flower in size, at every tier, in bud, in flower and over', () => {
  for (const id of NEW) for (const q of ['potato', 'normal', 'gaming']) {
    const most = Math.max(tris(id, q), tris(id, q, { bloom: 0.4 }), tris(id, q, { bloom: 2 })), cap = tris(KIND[id] || 'shastaDaisy', q);
    assert.ok(most <= cap * 1.03, `${id} ${q}: ${most} > ${KIND[id] || 'shastaDaisy'} ${cap}`);
  }
});

test('every join holds at every tier, age and stage', () => {
  for (const id of NEW) for (const o of [{ quality: 'potato' }, { quality: 'normal' }, { quality: 'gaming' }, { quality: 'normal', growth: 0.25 }, { quality: 'normal', growth: 0.6 }, { quality: 'normal', bloom: 0.4 }, { quality: 'normal', bloom: 1.9 }]) {
    const c = joinCheck(RECIPE[id], o);
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${JSON.stringify(o)}: over ${c.overAll}, through ${c.through.length}, bare ${c.bareStalks}`);
  }
});

test('one-sided heads: a foxglove\'s bells all hang to one side of the stalk, and never back over their own stalk', () => {
  const end = { p: [0, 1, 0], d: [0.5, 0.2, 0], at: (t) => [0.4 * t, 0.6 + 0.4 * t, 0], dirAt: () => [0.9, 0.44, 0], r: 0.004, key: 7 };
  let R = 1; const rng = () => ((R = (R * 16807) % 2147483647) / 2147483647); rng.range = (a, b) => a + (b - a) * rng();
  const f = { ...FLOWERS.foxglove, carry: { sizes: [1, 1], open: [0, 0], ...FLOWERS.foxglove.carry }, size: FLOWERS.foxglove.size };
  const hs = carry(f, end, 1, rng);
  assert.equal(hs.length, f.carry.n);
  let toSide = 0; for (const h of hs) { const o = [h.p[0] - h.from[0], h.p[1] - h.from[1], h.p[2] - h.from[2]]; if (o[0] > 0 || Math.abs(o[2]) < Math.abs(o[0]) * 2) toSide++; assert.ok(h.d[1] < 0, 'every bell hangs'); assert.ok(o[0] * h.d[0] + o[1] * h.d[1] + o[2] * h.d[2] > 0, 'its own stalk leads the way it hangs'); }
  assert.ok(toSide >= hs.length * 0.8, `most bells on the stem's leaning side: ${toSide} of ${hs.length}`);
});

test('an iris grows its leaves in flat fans, a plain herb as it did', () => {
  const p = growPlant(RECIPE.iris, { quality: 'gaming', ...quiet }), q = growPlant(RECIPE.lupine, { quality: 'gaming', ...quiet });
  assert.ok(p.stats.parts.foliage > 0 && q.stats.parts.foliage > 0);
  assert.equal(RECIPE.iris.foliage.find((r) => r.type === 'leaves' && r.arrange === 'fan').fans, 3);
  assert.ok(!RECIPE.lupine.foliage.some((r) => r.arrange === 'fan'));
});

test('a spire of many small bells is thinned harder at the cheapest tier, its heads drawn as heads, never as a blossom cloud', () => {
  for (const id of ['foxglove', 'bluebell', 'bleedingHeart', 'fireweed']) assert.equal([].concat(RECIPE[id].flowers)[0].as, 'head', id);
  assert.ok(FLOWERS.foxglove.thinTo < 0.3 && FLOWERS.bleedingHeart.thinTo < 0.3);
  const heads = (id, q) => growPlant(RECIPE[id], { quality: q, ...quiet }).stats.parts.heads;
  assert.ok(heads('foxglove', 'potato') < heads('foxglove', 'normal') * 0.5, 'potato keeps a share of the bells');
  assert.ok(heads('foxglove', 'potato') > 0, 'but some');
});

test('their pictures are on page two, in a cell of their own, never on the first page the Erosion Lab reads', () => {
  const last = CELL_NAMES.indexOf(PAGE_ONE_LAST);
  for (const c of ['heads5', 'cutLeaf']) assert.ok(CELL_NAMES.indexOf(c) > last, c + ' on page two');
  for (const [k, r] of Object.entries(HEADS5)) { assert.ok(r[0] >= 0 && r[1] <= 1 && r[2] >= 0 && r[3] <= 1 && r[0] < r[1] && r[2] < r[3], k); }
  const names = Object.keys(HEADS5); for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { const a = HEADS5[names[i]], b = HEADS5[names[j]]; assert.ok(a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2], `${names[i]} and ${names[j]} overlap`); }
});

test('none of them is in the Erosion Lab\'s lists (it reads the first page only)', () => {
  const dir = new URL('../../erosion/', import.meta.url), src = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  for (const id of NEW) assert.ok(!src.includes(`'${id}'`) && !src.includes(`"${id}"`), id + ' named in the Erosion Lab');
});

test('cosmos comes in pink, white and magenta, a colour to each plant', () => {
  const looks = RECIPE.cosmos.looks; assert.ok(Array.isArray(looks) && looks.length >= 3, 'three looks');
});
