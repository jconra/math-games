// FLORA CROPS: eight field crops of the 1880s (wheat, rice, corn, pumpkin, cabbage, tomato, carrot, cotton), each shown as
// one plant, a row and a field, and through its year: seedling, green, in flower, ripe, and what is left after its harvest
// (`harvest`, laid over the recipe by `harvested`). The rules they brought: the third colour turning in autumn (a wheat's
// ears ripening gold: `leaf.autumn.c`), a part's own autumn colours (a foliage rule's `leaf.autumn`), a fruit's own third
// colour (`fruit.c`, a tomato's green calyx), domes with ribs (a pumpkin) that hang from a stalk's tip onto the ground
// (`hang`), swell after the flowers (`swell`) and ripen with the season (`ripe`), twine from a stake toward the stem
// (`toMiddle`), and a crop's spacing (`crop`) for the lab's Row and Crop fills.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { growPlant } from '../lib/grow.js';
import { RECIPE, RECIPES, inAutumn, harvested } from '../lib/recipes.js';
import { CELLS, packCells, PAGE_ONE_LAST, CELL_NAMES } from '../lib/cells.js';
import { FLOWERS } from '../lib/flower.js';

const quiet = { light: false };
const CROPS = ['wheat', 'rice', 'corn', 'pumpkin', 'cabbage', 'tomato', 'carrot', 'cotton'];
const PICS = ['wheat', 'cerealYoung', 'stubble', 'rice', 'cornBits', 'pumpkinLeaf', 'cottonLeaf', 'cabbageLeaf', 'carrotLeaf', 'tomatoLeaf', 'tomatoTruss', 'cottonBoll'];
// the kind each costs no more than: wheat and rice a grass tuft (a field of thousands), corn a sunflower, the cabbage a
// hosta, the carrot a ground fern, the bushes and the pumpkin's spreading vines a sagebrush
const KIND = { wheat: 'tuftTall', rice: 'tuftTall', corn: 'sunflower', cabbage: 'hosta', carrot: 'groundFern', pumpkin: 'sagebrush', tomato: 'sagebrush', cotton: 'sagebrush' };
const grow = (id, o = {}) => growPlant(typeof id === 'string' ? RECIPE[id] : id, { quality: 'normal', ...quiet, ...o });
const tris = (id, q, o = {}) => grow(id, { quality: q, ...o }).triangles;
const rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const box = (p) => { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.vertices; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.position[i * 3 + k]); mx[k] = Math.max(mx[k], p.position[i * 3 + k]); } return { mn, mx }; };

test('the crops are in the library, in their own group, with their pictures, flowers and spacing', () => {
  for (const id of CROPS) { assert.equal(RECIPE[id]?.family, 'Crops', id); assert.ok(RECIPE[id].crop && RECIPE[id].crop.along > 0 && RECIPE[id].crop.apart >= RECIPE[id].crop.along, id + ' spacing'); }
  for (const c of PICS) assert.ok(CELLS[c], c);
  for (const id of CROPS) if (RECIPE[id].flowers) assert.ok(FLOWERS[RECIPE[id].flowers.flower], id);
  for (const f of ['squash', 'tomato', 'cotton']) assert.ok(FLOWERS[f], f);
});

test('their pictures are on the second page, and the Erosion Lab is never handed them', () => {
  const last = CELL_NAMES.indexOf(PAGE_ONE_LAST);
  for (const c of PICS) assert.ok(CELL_NAMES.indexOf(c) > last, c + ' on page two');
  assert.ok(CELL_NAMES.indexOf('wheat') > CELL_NAMES.indexOf('heads6'), 'after the jungle\'s pictures');
  const pk = packCells(); for (const c of Object.keys(CELLS)) assert.ok(pk.px[c] || (pk.next && pk.next.px[c]), c);
  const lists = ['pipeline.js', 'trees.js', 'view.js', 'main.js'].map((f) => readFileSync(new URL('../../erosion/' + f, import.meta.url), 'utf8')).join('\n');
  for (const id of CROPS) assert.ok(!new RegExp(`['"]${id}['"]`).test(lists), `${id} is not in the Erosion Lab's lists`);
});

test('each costs no more than its kind, in bud, in flower, ripe and after its harvest; wheat and rice as cheap as a grass tuft', () => {
  for (const q of ['potato', 'normal', 'gaming']) for (const id of CROPS) {
    const t = Math.max(tris(id, q), tris(id, q, { bloom: 0.4 }), tris(id, q, { bloom: 1.95 }), tris(harvested(RECIPE[id]), q)), k = tris(KIND[id], q);
    assert.ok(t <= k * 1.03, `${id} ${q}: ${t} > ${KIND[id]} ${k}`);
  }
  for (const id of ['wheat', 'rice']) for (const q of ['potato', 'normal', 'gaming', 'map']) assert.ok(tris(id, q) <= tris('tuftTall', q), `${id} ${q}`);
});

test('no glowing lime greens; the cabbage blue-green; wheat and rice ripen gold, ears and all', () => {
  for (const id of CROPS) { const [r, g, b] = rgb(RECIPE[id].leaf.b); if (g > r * 1.15 && g > b * 1.4) assert.ok(g <= 190, `${id} ${RECIPE[id].leaf.b}`); }
  { const [r, g, b] = rgb(RECIPE.cabbage.leaf.b); assert.ok(b > r && b > g * 0.7, 'cabbage blue-green'); }
  for (const id of ['wheat', 'rice']) {
    const ripe = inAutumn(RECIPE[id], 1).leaf, [r, g, b] = rgb(ripe.c), [r0, g0] = rgb(RECIPE[id].leaf.c);
    assert.ok(r > g && g > b * 1.3 && r0 < g0, `${id}: green ears ${RECIPE[id].leaf.c} -> gold ${ripe.c}`);
  }
});

test('the shapes: corn taller than a man, wheat and rice about knee to hip high, pumpkin vines spreading low, a tomato on its stake', () => {
  const h = (id) => box(grow(id)).mx[1];
  assert.ok(h('corn') > 2.0 && h('corn') < 2.9, 'corn ' + h('corn'));
  for (const id of ['wheat', 'rice']) assert.ok(h(id) > 0.7 && h(id) < 1.15, id + ' ' + h(id));
  const p = box(grow('pumpkin')); assert.ok(p.mx[1] < 0.9 && Math.max(p.mx[0] - p.mn[0], p.mx[2] - p.mn[2]) > 2, 'pumpkin low and wide');
  assert.ok(h('tomato') > 1.3, 'the stake stands above the plant');
  assert.ok(RECIPE.tomato.axes.some((a) => a.tag === 'stake' && a.wood && a.wood.bark === 'oak') && RECIPE.tomato.axes.some((a) => a.tag === 'twine' && a.toMiddle), 'a wooden stake and twine (no wire, no plastic)');
  assert.ok(h('cabbage') < 0.45 && h('carrot') < 0.5, 'cabbage and carrot low');
  assert.ok(RECIPE.rice.water, 'rice stands in water');
});

test('each grows from a young form of its own, never a bare stalk, never more than grown', () => {
  for (const id of CROPS) for (const g of [0.15, 0.4]) {
    const y = grow(id, { growth: g }), full = grow(id);
    assert.ok((y.stats.parts.foliage || 0) + (y.stats.parts.cards || 0) > 0, `${id} at ${g} has leaves`);
    assert.ok(y.height < full.height * 0.97 || box(y).mx[0] - box(y).mn[0] < box(full).mx[0] - box(full).mn[0], `${id} at ${g} smaller`);
  }
});

test('a pumpkin swells after its flowers and ripens orange; a tomato\'s fruit red with green calyxes; cotton bolls open white', () => {
  const dome = (b) => grow('pumpkin', { quality: 'gaming', bloom: b }).stats.parts.foliage;
  assert.ok(dome(0.5) < dome(1.6), 'no pumpkins before the flowers');
  const pf = RECIPE.pumpkin.foliage.find((f) => f.type === 'domes'); { const [r, g, b] = rgb(pf.ripe.b); assert.ok(r > 200 && g > 100 && b < 80, 'ripe orange'); }
  assert.ok(pf.ribs >= 8 && pf.hang, 'ribbed, hanging onto the ground');
  { const fr = RECIPE.tomato.flowers.fruit, [r, g] = rgb(fr.b), [r2, g2] = rgb(fr.c); assert.ok(r > g * 3 && g2 > r2, 'red tomatoes, green calyxes'); }
  { const fr = RECIPE.cotton.flowers.fruit; assert.ok(Math.min(...rgb(fr.b)) > 230, 'white bolls'); }
});

test('after harvest: stubble, dry stalks without ears, pumpkins on dead vines, bare cotton; and only crops change', () => {
  for (const id of CROPS) assert.ok(RECIPE[id].harvest, id + ' has a harvest');
  assert.ok(box(grow(harvested(RECIPE.wheat))).mx[1] < 0.3, 'wheat cut to stubble');
  assert.ok(!harvested(RECIPE.corn).axes.some((a) => a.tag === 'ear'), 'corn ears picked');
  assert.ok(!harvested(RECIPE.cotton).flowers, 'cotton picked');
  assert.ok(harvested(RECIPE.pumpkin).foliage.every((f) => f.type === 'domes'), 'only the pumpkins left');
  assert.equal(harvested(RECIPE.oak), RECIPE.oak, 'a plant that is not a crop is unchanged');
  for (const id of CROPS) { const t = tris(harvested(RECIPE[id]), 'normal'); assert.ok(t > 0, id + ' leaves something'); }
});
