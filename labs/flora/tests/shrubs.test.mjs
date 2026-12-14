// FLORA SHRUBS: eleven shrubs and bushes (lilac, hydrangea, rhododendron, holly, boxwood, lavender, heather, gorse,
// blueberry, elderberry, manzanita) and three varieties (white lilac, pink hydrangea, a clipped boxwood hedge), held
// against photographs. The rules they brought: a shrub grows from a small shrub of its own shape (`shrubYoung` in
// recipes.js: every stem from the start, no seed leaves, no lone whip), stems set out along a row (`row`, a hedge), a
// clipped box (`box` with `inside`), and a third picture of heads (thyrse, mophead, truss, heath spike: HEADS3).
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, joinCheck } from '../lib/grow.js';
import { RECIPE, inAutumn } from '../lib/recipes.js';
import { CELLS, HEADS3, packCells } from '../lib/cells.js';
import { FLOWERS } from '../lib/flower.js';

const quiet = { light: false };
const MAIN = ['lilac', 'hydrangea', 'rhododendron', 'holly', 'boxwood', 'lavender', 'heather', 'gorse', 'blueberry', 'elderberry', 'manzanita'];
const ALL = [...MAIN, 'lilacWhite', 'hydrangeaPink', 'boxwoodHedge'];
// the kind each costs no more than: the big flowering bushes a wild rose, the holly and manzanita a hazel, the low and small ones a sagebrush
const KIND = { lilac: 'wildRose', lilacWhite: 'wildRose', hydrangea: 'wildRose', hydrangeaPink: 'wildRose', rhododendron: 'wildRose', elderberry: 'wildRose', gorse: 'wildRose',
  holly: 'hazel', manzanita: 'hazel', boxwood: 'sagebrush', boxwoodHedge: 'sagebrush', lavender: 'sagebrush', heather: 'sagebrush', blueberry: 'sagebrush' };
const tris = (id, q, o = {}) => growPlant(RECIPE[id], { quality: q, ...quiet, ...o }).triangles;
// (the width across all but the outermost 3% of its corners: one stray leaf does not make a bush wider)
const span = (id, o = {}) => { const p = growPlant(RECIPE[id], { quality: 'normal', ...quiet, ...o }), a = []; for (let i = 0; i < p.vertices; i++) a.push(Math.hypot(p.position[i * 3], p.position[i * 3 + 2])); a.sort((x, y) => x - y); return { w: 2 * a[Math.floor(a.length * 0.97)], h: p.height, p }; };
const rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));

test('the shrubs are in the library in the right groups; their pictures and flowers exist', () => {
  for (const id of ['holly', 'boxwood', 'boxwoodHedge', 'blueberry', 'manzanita']) assert.equal(RECIPE[id]?.family, 'Shrubs', id);
  for (const id of ['lilac', 'lilacWhite', 'hydrangea', 'hydrangeaPink', 'rhododendron', 'lavender', 'heather', 'gorse', 'elderberry']) assert.equal(RECIPE[id]?.family, 'Flowering trees and bushes', id);
  for (const c of ['holly', 'box', 'heads3']) assert.ok(CELLS[c], c);
  for (const k of ['thyrse', 'mophead', 'truss', 'heathSpike']) assert.ok(HEADS3[k], k);
  for (const id of ALL) if (RECIPE[id].flowers) assert.ok(FLOWERS[RECIPE[id].flowers.flower], id + ' ' + RECIPE[id].flowers.flower);
});

test('every picture the library has still packs into the atlas (its two pages since FLORA GROUND)', () => {
  const names = Object.keys(CELLS), pk = packCells(names);
  assert.ok(pk.width <= 4096 && pk.height <= 4096, `${pk.width}x${pk.height}`);
  for (const n of names) assert.ok(pk.px[n] || (pk.next && pk.next.px[n]), n);
});

test('each costs no more than its kind (a wild rose, a hazel or a sagebrush), in bud, in flower and after', () => {
  for (const q of ['potato', 'normal', 'gaming']) for (const id of ALL) {
    const t = Math.max(tris(id, q), tris(id, q, { bloom: 0.4 }), tris(id, q, { bloom: 2 })), k = tris(KIND[id], q);
    assert.ok(t <= k * 1.03, `${id} ${q}: ${t} > ${KIND[id]} ${k}`);
  }
});

test('no glowing lime greens; the holly and rhododendron dark, the lavender and manzanita grey-green; the flowers their own colours', () => {
  for (const id of ALL) { const [r, g, b] = rgb(RECIPE[id].leaf.b); if (g > r * 1.15 && g > b * 1.4) assert.ok(g <= 152, `${id} ${RECIPE[id].leaf.b}`); }
  const lum = (c) => { const [r, g, b] = rgb(c); return 0.3 * r + 0.59 * g + 0.11 * b; };
  for (const id of ['holly', 'rhododendron']) assert.ok(lum(RECIPE[id].leaf.a) < 90 && lum(RECIPE[id].leaf.a) < lum(RECIPE.lilac.leaf.a), `${id} dark: ${RECIPE[id].leaf.a}`);
  for (const id of ['lavender', 'manzanita']) { const [r, g, b] = rgb(RECIPE[id].leaf.b); assert.ok(b > g * 0.75 && g - r < 30, `${id} grey-green: ${RECIPE[id].leaf.b}`); }
  const tip = (f) => rgb(FLOWERS[f].colours.tip);
  { const [r, g, b] = tip('lilac'); assert.ok(b > g * 1.2 && r > g, 'lilac purple'); }
  { const [r, g, b] = tip('lilacWhite'); assert.ok(Math.min(r, g, b) > 200, 'white lilac'); }
  { const [r, g, b] = tip('hydrangea'); assert.ok(b > r * 1.3, 'hydrangea blue'); }
  { const [r, g, b] = tip('hydrangeaPink'); assert.ok(r > g * 1.3, 'hydrangea pink'); }
  { const [r, g, b] = tip('gorse'); assert.ok(r > 200 && g > 160 && b < 80, 'gorse yellow'); }
  { const [r, g, b] = tip('heather'); assert.ok(r > g * 1.3 && b > g, 'heather pink-purple'); }
  { const [r, g, b] = rgb(RECIPE.holly.flowers.fruit.b); assert.ok(r > g * 3, 'holly berries red'); }
  { const [r, g, b] = rgb(RECIPE.blueberry.flowers.fruit.b); assert.ok(b > r, 'blueberries blue'); }
  { const [r, g, b] = rgb(RECIPE.manzanita.wood.b); assert.ok(r > g * 1.8, 'manzanita wood red'); }
});

test('the shapes: a holly taller than wide, a hydrangea, heather and hedge far wider than tall, the boxwood ball low and round, the lavender and heather low', () => {
  const s = Object.fromEntries(ALL.map((id) => [id, span(id)]));
  assert.ok(s.holly.h > s.holly.w, `holly ${s.holly.w.toFixed(1)}x${s.holly.h.toFixed(1)}`);
  assert.ok(s.hydrangea.w > s.hydrangea.h * 1.3, 'hydrangea a wide mound');
  assert.ok(s.heather.w > s.heather.h * 1.3 && s.heather.h < 0.8, `heather a low mound ${s.heather.w.toFixed(2)}x${s.heather.h.toFixed(2)}`);
  assert.ok(s.lavender.h < 0.9, 'lavender low');
  assert.ok(s.boxwoodHedge.w > s.boxwoodHedge.h * 2.5, 'a hedge, long and low');
  assert.ok(s.boxwood.h < 1.4 && s.boxwood.w < s.boxwood.h * 1.6, 'a boxwood ball');
  for (const id of ['lilac', 'elderberry', 'gorse', 'rhododendron', 'manzanita']) assert.ok(s[id].w < 6.5, `${id} ${s[id].w.toFixed(1)} wide`);
});

test('a shrub grows from a small shrub of its own shape: several stems from the ground from the start, never one whip', () => {
  for (const id of ['lilac', 'hydrangea', 'rhododendron', 'lavender', 'heather', 'gorse', 'blueberry', 'elderberry', 'boxwood']) {
    const r = RECIPE[id]; assert.ok(r.noSeedLeaves && r.youngReach, id);
    const stems = r.axes.filter((a) => !a.on); assert.ok(stems.some((a) => (a.n ?? 1) >= 5 && (a.at ?? 0) === 0), `${id}: its stems start together`);
    const y = span(id, { growth: 0.15 }), g = span(id); assert.ok(y.w / y.h > (g.w / g.h) * 0.55, `${id} young ${(y.w / y.h).toFixed(2)} vs grown ${(g.w / g.h).toFixed(2)}`);
  }
});

test('the year: holly berries red in winter on dark evergreen leaves; heather bronze-green in winter; blueberry red in autumn; a hydrangea\'s heads fade papery', () => {
  assert.ok(RECIPE.holly.flowers.fruit && !RECIPE.holly.leaf.autumn, 'holly berries, evergreen');
  { const s0 = rgb(RECIPE.heather.leaf.b), [r, g, b] = rgb(inAutumn(RECIPE.heather, 0.9).leaf.b); assert.ok(r > s0[0] && g < s0[1] && g > r * 0.8, 'heather dulls to a bronze-green in winter, not all brown at once'); }
  { const [r, g, b] = rgb(inAutumn(RECIPE.blueberry, 0.9).leaf.b); assert.ok(r > g * 1.8, 'blueberry red'); }
  assert.ok(FLOWERS.hydrangea.fade && FLOWERS.hydrangea.colours.faded, 'hydrangea heads fade');
  for (const id of ['elderberry', 'blueberry', 'manzanita']) assert.ok(RECIPE[id].flowers.fruit, id + ' berries');
});

test('in the wind the clipped boxwood barely moves, far less than a lilac or a hydrangea', () => {
  const most = (id) => { const { p } = span(id); let o = 0; for (let i = 0; i < p.vertices; i++) o = Math.max(o, p.bendA[i * 4 + 3]); return o; };
  const box = Math.max(most('boxwood'), most('boxwoodHedge'));
  for (const id of ['lilac', 'hydrangea']) assert.ok(most(id) > box * 4, `${id} ${most(id).toFixed(3)} vs boxwood ${box.toFixed(3)}`);
});

test('nothing floats, nothing through a flower: at the cheapest tier, the Map form, young, in bud, after flowering, with berries, and in autumn (the rest of the sweep is rigs/flora-joins/sweep.mjs)', () => {
  for (const id of ALL) for (const o of [{ quality: 'potato' }, { quality: 'map' }, { quality: 'normal', growth: 0.25 }, { quality: 'normal', bloom: 0.4 }, { quality: 'potato', bloom: 1.85 }, { quality: 'potato', bloom: 2 }]) {
    const c = joinCheck(RECIPE[id], o);
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${JSON.stringify(o)}`);
  }
  for (const id of ['heather', 'blueberry', 'elderberry', 'lilac']) { const c = joinCheck(inAutumn(RECIPE[id], 0.8), { quality: 'potato', bloom: 2 }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} autumn`); }
});
