// FLORA BROADLEAF 1: six broadleaf trees from the Plant list (sugar maple, Japanese maple red and green, olive, live oak,
// baobab, umbrella acacia), held against photographs, and the rules they brought: autumn colours mixed on one tree
// (`autumn.mix`), bark that twists along a trunk (`spin`), the smooth bark, and each costing no more than its kind.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, joinCheck } from '../lib/grow.js';
import { RECIPE, inAutumn } from '../lib/recipes.js';
import { CELLS, BARKS } from '../lib/cells.js';

const quiet = { light: false };
const BROAD = ['sugarMaple', 'japaneseMaple', 'japaneseMapleGreen', 'olive', 'liveOak', 'baobab', 'umbrellaAcacia'];
const tris = (id, q) => growPlant(RECIPE[id], { quality: q, ...quiet }).triangles;
const span = (id, o = {}) => { const p = growPlant(RECIPE[id], { quality: 'normal', ...quiet, ...o }); let w = 0; for (let i = 0; i < p.vertices; i++) w = Math.max(w, Math.hypot(p.position[i * 3], p.position[i * 3 + 2])); return { w: 2 * w, h: p.height, p }; };
const rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));

test('the new ones are in the library as broadleaf trees; only one tree is called a maple of the old ones', () => {
  for (const id of BROAD) assert.equal(RECIPE[id]?.family, 'Broadleaf trees', id);
  assert.ok(!/maple/i.test(RECIPE.roundCrown.label), 'the round-crowned tree no longer called a maple');
  for (const c of ['maple', 'japMaple', 'baobab', 'olive', 'acacia', 'moss']) assert.ok(CELLS[c], c);
  assert.ok(BARKS.includes('smooth'));
  assert.equal(RECIPE.beech.wood.bark, 'smooth', 'the beech on smooth grey bark, apart from the oak');
});

test('each costs no more than its kind: a tree the birch, the live oak and the baobab the oak; the beech and hazel no dearer for their changes', () => {
  const kind = { sugarMaple: 'birch', japaneseMaple: 'birch', japaneseMapleGreen: 'birch', olive: 'birch', umbrellaAcacia: 'birch', liveOak: 'oak', baobab: 'oak' };
  const before = { beech: [674, 2834, 6742], hazel: [428, 1358, 3232] };
  ['potato', 'normal', 'gaming'].forEach((q, k) => {
    for (const [id, o] of Object.entries(kind)) assert.ok(tris(id, q) <= tris(o, q) * 1.03, `${id} ${q}: ${tris(id, q)} > ${o} ${tris(o, q)}`);          // (3%: a budget wobbles by a few triangles)
    for (const [id, b] of Object.entries(before)) assert.ok(tris(id, q) <= b[k] * 1.03, `${id} ${q}: ${tris(id, q)} > ${b[k]}`);
  });
});

test('a sugar maple turns orange, red and yellow on one tree; the red Japanese maple is red all summer, the green one green', () => {
  const au = inAutumn(RECIPE.sugarMaple, 0.9), mixes = au.leaf.mixes;
  assert.ok(mixes && mixes.length >= 3, 'a mix of colours');
  const hue = ([r, g, b]) => (r > g * 1.8 ? 'red' : r > g * 1.25 ? 'orange' : 'yellow');
  const kinds = new Set(mixes.map(([, b]) => hue(rgb(b)))); assert.ok(kinds.has('red') && kinds.has('orange') && kinds.has('yellow'), [...kinds].join(' '));
  assert.equal(inAutumn(RECIPE.sugarMaple, 0).leaf.mixes, undefined, 'one green in summer');
  const [r, g] = rgb(RECIPE.japaneseMaple.leaf.b), [r2, g2] = rgb(RECIPE.japaneseMapleGreen.leaf.b);
  assert.ok(r > g * 2 && g2 > r2 * 1.2);
});

test('no glowing lime greens: each tree\'s brightest green is a deep one, as the cycad\'s and the tree fern\'s (a silvery olive is not a lime)', () => {
  for (const id of BROAD) { const [r, g, b] = rgb(RECIPE[id].leaf.b); if (!(g > r * 1.15 && g > b * 1.4)) continue; assert.ok(g <= 152, `${id} ${RECIPE[id].leaf.b}`); }
});

test('the shapes: a live oak and an umbrella acacia far wider than tall, a Japanese maple wider than tall, a sugar maple taller than wide, a baobab a bottle', () => {
  const lo = span('liveOak'), ac = span('umbrellaAcacia'), jm = span('japaneseMaple'), sm = span('sugarMaple');
  assert.ok(lo.w > lo.h * 1.6, `live oak ${lo.w.toFixed(1)} wide, ${lo.h.toFixed(1)} tall`);
  assert.ok(ac.w > ac.h * 1.2, `acacia ${ac.w.toFixed(1)} wide, ${ac.h.toFixed(1)} tall`);
  assert.ok(jm.w > jm.h * 1.1, `Japanese maple ${jm.w.toFixed(1)} wide, ${jm.h.toFixed(1)} tall`);
  assert.ok(sm.h > sm.w * 1.0, `sugar maple ${sm.w.toFixed(1)} wide, ${sm.h.toFixed(1)} tall`);
  const o = RECIPE.baobab.axes[0].outline; assert.ok(Math.max(...o) > o[0] && o[o.length - 1] < Math.max(...o) * 0.75, 'a bottle: swells, then narrows to under three quarters of its widest');
});

test('a baobab is bare in the dry season and in leaf in the wet; it drops them late in the year', () => {
  const p = (o) => growPlant(RECIPE.baobab, { quality: 'normal', ...quiet, ...o }).stats.parts.cards;
  assert.ok(p({}) > 100, 'in leaf');
  assert.ok(p({ bloom: 0.2 }) < p({}) * 0.1, 'bare before the rains');
  assert.ok(growPlant(inAutumn(RECIPE.baobab, 1), { quality: 'normal', ...quiet }).stats.parts.cards < p({}) * 0.1, 'bare late in the year');
});

test('in the wind the baobab\'s and the live oak\'s trunks stay put while their outer branches move', () => {
  for (const id of ['baobab', 'liveOak']) {
    const { p } = span(id), H = RECIPE[id].axes[0].len * 0.8, R = RECIPE[id].axes[0].r0 * 2.6; let trunk = 0, outer = 0;
    for (let i = 0; i < p.vertices; i++) { const x = p.position[i * 3], y = p.position[i * 3 + 1], z = p.position[i * 3 + 2], r = Math.hypot(x, z), w = p.bendA[i * 4 + 3]; if (p.wind[i * 4 + 3] === 255 && y < H && r < R) trunk = Math.max(trunk, w); if (r > p.radius * 0.7) outer = Math.max(outer, w); }
    assert.ok(outer > trunk * 3, `${id}: trunk ${trunk.toFixed(3)}, outer ${outer.toFixed(3)}`);
  }
});

test('nothing floats, nothing through a flower: the new ones and the changed beech and hazel at the cheapest tier, the Map form, young, bare and in autumn (the rest of the sweep is rigs/flora-joins/sweep.mjs)', () => {
  for (const id of [...BROAD, 'beech', 'hazel']) for (const o of [{ quality: 'potato' }, { quality: 'map' }, { quality: 'normal', growth: 0.25 }, { quality: 'normal', bloom: 0.2 }]) {
    const c = joinCheck(RECIPE[id], o);
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${JSON.stringify(o)}`);
  }
  for (const id of ['sugarMaple', 'baobab']) { const c = joinCheck(inAutumn(RECIPE[id], 0.8), { quality: 'potato' }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} autumn`); }
});
