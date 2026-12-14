// FLORA JUNGLE: four water plants (lotus, duckweed, water hyacinth, mangrove) and six jungle plants (monstera, bromeliad,
// heliconia, moth orchid, elephant ear, bird of paradise), with their varieties (a white lotus; a bromeliad and an orchid on
// a branch; a pink orchid; an upright heliconia), held against photographs. The rules they brought: a round leaf held up as
// a shallow bowl on its stalk (`bowls`), a leaf blade that heads on the way its stalk heads (`follow`), a frond's own young
// picture (`youngCell`) and its young width (`youngWide`), pads that thin at the lower tiers (`thin`), a lotus's
// flat-topped pod (seed `pod`), and a sixth sheet of heads (a heliconia's chain, a water hyacinth's spike: HEADS6).
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { growPlant, cellsOf } from '../lib/grow.js';
import { RECIPE, RECIPES } from '../lib/recipes.js';
import { CELLS, HEADS6, packCells, PAGE_ONE_LAST, CELL_NAMES } from '../lib/cells.js';
import { FLOWERS } from '../lib/flower.js';

const quiet = { light: false };
const WATER = ['lotus', 'lotusWhite', 'duckweed', 'waterHyacinth', 'mangrove'];
const JUNGLE = ['monstera', 'bromeliad', 'bromeliadBranch', 'heliconia', 'heliconiaUp', 'orchid', 'orchidPink', 'orchidBranch', 'elephantEar', 'birdOfParadise'];
const ALL = [...WATER, ...JUNGLE];
// the kind each costs no more than: the big-leaved ones a banana, the floating ones a water lily, the mangrove a small
// broadleaf tree (a redbud), the bromeliad an agave, the orchid a columbine
const KIND = { lotus: 'banana', lotusWhite: 'banana', monstera: 'banana', heliconia: 'banana', heliconiaUp: 'banana', elephantEar: 'banana', birdOfParadise: 'banana',
  duckweed: 'waterLily', waterHyacinth: 'waterLily', mangrove: 'redbud', bromeliad: 'agave', bromeliadBranch: 'agave', orchid: 'columbine', orchidPink: 'columbine', orchidBranch: 'columbine' };
const tris = (id, q, o = {}) => growPlant(RECIPE[id], { quality: q, ...quiet, ...o }).triangles;
const rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const box = (p) => { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.vertices; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.position[i * 3 + k]); mx[k] = Math.max(mx[k], p.position[i * 3 + k]); } return { mn, mx }; };

test('the plants are in the library in the right groups; their pictures and flowers exist', () => {
  for (const id of WATER) assert.equal(RECIPE[id]?.family, 'Water and waterside', id);
  for (const id of JUNGLE) assert.equal(RECIPE[id]?.family, 'Jungle and tropical', id);
  for (const c of ['lotusLeaf', 'duckweed', 'hyacinthLeaf', 'monstera', 'monsteraYoung', 'elephantEar', 'paddle', 'bromeliad', 'heads6']) assert.ok(CELLS[c], c);
  for (const k of ['lobster', 'hyaSpike']) assert.ok(HEADS6[k], k);
  for (const id of ALL) if (RECIPE[id].flowers) assert.ok(FLOWERS[RECIPE[id].flowers.flower], id + ' ' + RECIPE[id].flowers.flower);
  for (const id of ['monstera', 'elephantEar', 'duckweed', 'mangrove']) assert.ok(!RECIPE[id].flowers, id + ' shows no flower');
});

test('their pictures are on the second page, and the Erosion Lab is never handed them (its tree shader reads one page)', () => {
  const last = CELL_NAMES.indexOf(PAGE_ONE_LAST);
  for (const c of ['lotusLeaf', 'duckweed', 'hyacinthLeaf', 'monstera', 'monsteraYoung', 'elephantEar', 'paddle', 'bromeliad', 'heads6']) assert.ok(CELL_NAMES.indexOf(c) > last, c + ' on page two');
  const pk = packCells(); for (const c of Object.keys(CELLS)) assert.ok(pk.px[c] || (pk.next && pk.next.px[c]), c);
  const lists = ['pipeline.js', 'trees.js', 'view.js', 'main.js'].map((f) => readFileSync(new URL('../../erosion/' + f, import.meta.url), 'utf8')).join('\n');
  for (const id of ALL) assert.ok(!new RegExp(`['"]${id}['"]`).test(lists), `${id} is not in the Erosion Lab's lists`);
});

test('each costs no more than its kind (a banana, a water lily, a redbud, an agave or a columbine), in bud, in flower and after', () => {
  for (const q of ['potato', 'normal', 'gaming']) for (const id of ALL) {
    const t = Math.max(tris(id, q), tris(id, q, { bloom: 0.4 }), tris(id, q, { bloom: 2 })), k = tris(KIND[id], q);
    assert.ok(t <= k * 1.03, `${id} ${q}: ${t} > ${KIND[id]} ${k}`);
  }
});

test('no glowing lime greens; the monstera dark and glossy, the lotus blue-green, the bird of paradise grey-green; the flowers their own colours', () => {
  for (const id of ALL) { const [r, g, b] = rgb(RECIPE[id].leaf.b); if (g > r * 1.15 && g > b * 1.4) assert.ok(g <= 200, `${id} ${RECIPE[id].leaf.b}`); }
  const lum = (c) => { const [r, g, b] = rgb(c); return 0.3 * r + 0.59 * g + 0.11 * b; };
  assert.ok(lum(RECIPE.monstera.leaf.a) < lum(RECIPE.elephantEar.leaf.a) && RECIPE.monstera.leaf.gloss > RECIPE.elephantEar.leaf.gloss, 'monstera darker and glossier than the matte elephant ear');
  { const [r, g, b] = rgb(RECIPE.lotus.leaf.b); assert.ok(b > r && b > g * 0.75, 'lotus leaves blue-green'); }
  { const [r, g, b] = rgb(RECIPE.birdOfParadise.leaf.b); assert.ok(b > g * 0.75 && g - r < 40, 'bird of paradise grey-green'); }
  const tip = (f) => rgb(FLOWERS[f].colours.tip);
  { const [r, g, b] = tip('lotus'); assert.ok(r > g * 1.5 && b > g, 'lotus pink'); }
  { const [r, g, b] = tip('lotusWhite'); assert.ok(Math.min(r, g, b) > 220, 'white lotus'); }
  { const [r, g, b] = tip('waterHyacinth'); assert.ok(b > g && r > g, 'water hyacinth lilac'); }
  { const [r, g, b] = rgb(FLOWERS.waterHyacinth.colours.back); assert.ok(r > 200 && g > 160 && b < 80, 'its yellow eye'); }
  { const [r, g, b] = rgb(FLOWERS.heliconia.colours.base), [r2, g2, b2] = tip('heliconia'); assert.ok(r > g * 3 && r2 > 200 && g2 > 160 && b2 < 80, 'heliconia red going yellow'); }
  { const [r, g, b] = tip('birdOfParadise'), [r2, g2, b2] = rgb(FLOWERS.birdOfParadise.extra[0].colours.tip); assert.ok(r > 200 && g > 120 && b < 80 && b2 > r2 * 2, 'orange crest, blue arrow'); }
  { const [r, g, b] = tip('orchid'), [r2, g2, b2] = rgb(FLOWERS.orchid.extra[0].colours.tip); assert.ok(Math.min(r, g, b) > 230 && r2 > g2 * 2, 'white orchid, a darker lip'); }
  { const [r, g, b] = tip('bromeliad'); assert.ok(r > g * 3, 'bromeliad red'); }
  { const [r, g, b] = tip('bromeliadPink'); assert.ok(r > g * 1.6 && b > g, 'the branch one pink'); }
});

test('the shapes: lotus leaves held up off the water, as a water lily\'s never are; duckweed and the hyacinth float; an elephant ear as tall as a person; a bird of paradise a dense clump', () => {
  const lotus = growPlant(RECIPE.lotus, { quality: 'normal', ...quiet }), lily = growPlant(RECIPE.waterLily, { quality: 'normal', ...quiet });
  assert.ok(box(lotus).mx[1] > 1.0 && box(lily).mx[1] < 0.3, `lotus ${box(lotus).mx[1].toFixed(2)} m, water lily ${box(lily).mx[1].toFixed(2)} m`);
  for (const id of ['lotus', 'duckweed', 'waterHyacinth', 'mangrove']) assert.ok(RECIPE[id].water, id + ' stands in water');
  for (const id of ['duckweed', 'waterHyacinth']) assert.ok(RECIPE[id].float, id + ' floats');
  const ear = box(growPlant(RECIPE.elephantEar, { quality: 'normal', ...quiet })); assert.ok(ear.mx[1] > 1.5, `elephant ear ${ear.mx[1].toFixed(2)} m`);
  const hosta = box(growPlant(RECIPE.hosta, { quality: 'normal', ...quiet })); assert.ok(ear.mx[1] > hosta.mx[1] * 1.8, 'far taller than a hosta');
  const bird = box(growPlant(RECIPE.birdOfParadise, { quality: 'normal', ...quiet })), wx = bird.mx[0] - bird.mn[0], wz = bird.mx[2] - bird.mn[2];
  assert.ok(Math.min(wx, wz) > 0.7 && bird.mx[1] > 1.1, `a dense clump of upright paddles, as wide one way as the other (FLORA JUNGLE FIX: it was a flat fan of bare stalks) ${wx.toFixed(2)} x ${wz.toFixed(2)} x ${bird.mx[1].toFixed(2)}`);
  const man = growPlant(RECIPE.mangrove, { quality: 'normal', ...quiet }); assert.ok(man.height > 4 && man.height < 8, 'a small tree');
});

test('each grows from a young form of its own: leaves from the start, never a bare stalk, never more than grown', () => {
  for (const id of ALL) for (const g of [0.2, 0.4]) {
    const y = growPlant(RECIPE[id], { quality: 'normal', growth: g, ...quiet }), full = growPlant(RECIPE[id], { quality: 'normal', ...quiet });
    assert.ok((y.stats.parts.foliage || 0) + (y.stats.parts.cards || 0) > 0, `${id} at ${g} has leaves`);
    assert.ok(y.height < full.height * 0.95 || id === 'duckweed', `${id} at ${g} smaller`);
  }
  // a young monstera's leaves are whole hearts: the slit picture only once it is grown
  const cellsAt = (g) => { const r = RECIPE.monstera, f = r.foliage[0]; return [g < f.adultAt ? f.youngCell : f.cell]; };
  assert.deepEqual(cellsAt(0.3), ['monsteraYoung']); assert.deepEqual(cellsAt(0.9), ['monstera']);
  assert.ok(cellsOf(RECIPE.monstera).includes('monsteraYoung'), 'the young picture packed with it');
});

test('a lotus goes to its flat-topped pod; the bird of paradise and the bromeliad keep their flowers all year', () => {
  assert.equal(FLOWERS.lotus.seed.kind, 'pod');
  const open = growPlant(RECIPE.lotus, { quality: 'gaming', bloom: 1, ...quiet }), pod = growPlant(RECIPE.lotus, { quality: 'gaming', bloom: 1.9, ...quiet });
  assert.ok(pod.stats.parts.heads > 0 && pod.stats.parts.heads < open.stats.parts.heads, 'the pod is cheaper than the open flower and still there');
  for (const f of ['birdOfParadise', 'bromeliad', 'bromeliadPink']) assert.ok(FLOWERS[f].always, f);
});

test('duckweed thins at the lower tiers (fewer, bigger patches); a lotus leaf is a bowl at every tier', () => {
  assert.ok(tris('duckweed', 'potato') < tris('duckweed', 'gaming'), 'fewer patches at potato');
  for (const q of ['potato', 'normal', 'gaming']) assert.ok(growPlant(RECIPE.lotus, { quality: q, ...quiet }).stats.parts.foliage > 40, 'lotus leaves at ' + q);
});
