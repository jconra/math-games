// FLORA BROADLEAF 2: five more broadleaf trees from the Plant list (eucalyptus, banyan fig, redbud, flowering dogwood
// white and pink, jacaranda), held against photographs, and the cherry and the apple told apart. The rules they brought:
// blossom that sits on the bare wood (`surface`, `onWood`: a redbud flowers on its twigs and its trunk), a blossom
// socket's own picture (`cell`), a clump's rim of single bigger leaves (paint's `rim`), and the grid fallback in packCells.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, joinCheck } from '../lib/grow.js';
import { RECIPE, inAutumn } from '../lib/recipes.js';
import { CELLS, BARKS, packCells } from '../lib/cells.js';
import { FLOWERS } from '../lib/flower.js';

const quiet = { light: false };
const NEW = ['eucalyptus', 'banyan', 'redbud', 'dogwood', 'dogwoodPink', 'jacaranda'];
const FLOWERING = ['redbud', 'dogwood', 'dogwoodPink', 'jacaranda'];
const tris = (id, q, o = {}) => growPlant(RECIPE[id], { quality: q, ...quiet, ...o }).triangles;
const span = (id, o = {}) => { const p = growPlant(RECIPE[id], { quality: 'normal', ...quiet, ...o }); let w = 0; for (let i = 0; i < p.vertices; i++) w = Math.max(w, Math.hypot(p.position[i * 3], p.position[i * 3 + 2])); return { w: 2 * w, h: p.height, p }; };
const rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));

test('the new ones are in the library, two as broadleaf trees and the flowering ones with the flowering trees; their pictures and flowers exist', () => {
  for (const id of ['eucalyptus', 'banyan']) assert.equal(RECIPE[id]?.family, 'Broadleaf trees', id);
  for (const id of FLOWERING) assert.equal(RECIPE[id]?.family, 'Flowering trees and bushes', id);
  for (const c of ['gum', 'peel', 'fig', 'aerialRoots', 'redbud', 'redbudBloom', 'dogwoodBloom', 'panicle', 'jacaranda']) assert.ok(CELLS[c], c);
  for (const f of ['redbud', 'dogwood', 'dogwoodPink', 'jacaranda']) assert.ok(FLOWERS[f], f);
  assert.ok(BARKS.includes('gum') && BARKS.length <= 16, 'the gum bark, and the bark atlas still has room');
});

test('every picture the library has still packs into the atlas, none overlapping on its page (the grid fallback when shelves run out; two pages since FLORA GROUND)', () => {
  const names = Object.keys(CELLS), pk = packCells(names);
  assert.ok(pk.width <= 4096 && pk.height <= 4096, `${pk.width}x${pk.height}`);
  for (const n of names) assert.ok(pk.px[n] || (pk.next && pk.next.px[n]), n);
  for (const page of [pk, pk.next].filter(Boolean)) {
    const ns = Object.keys(page.px), rs = ns.map((n) => page.px[n]);
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${ns[i]} overlaps ${ns[j]}`); }
  }
});

test('each costs no more than its kind: the eucalyptus the birch, the banyan the oak; the flowering ones the magnolia in flower and the birch out of it; the cherry and apple no dearer for their changes', () => {
  const before = { cherry: [2508, 10526, 25068], apple: [2270, 9524, 22678] };
  ['potato', 'normal', 'gaming'].forEach((q, k) => {
    assert.ok(tris('eucalyptus', q) <= tris('birch', q) * 1.03, `eucalyptus ${q}`);
    assert.ok(tris('banyan', q) <= tris('oak', q) * 1.03, `banyan ${q}: ${tris('banyan', q)} > oak ${tris('oak', q)}`);
    for (const id of FLOWERING) {
      assert.ok(tris(id, q) <= tris('magnolia', q) * 1.03, `${id} ${q} in flower: ${tris(id, q)} > magnolia ${tris('magnolia', q)}`);
      assert.ok(tris(id, q, { bloom: 2 }) <= tris('birch', q) * 1.03, `${id} ${q} in leaf: ${tris(id, q, { bloom: 2 })} > birch ${tris('birch', q)}`);
    }
    for (const [id, b] of Object.entries(before)) assert.ok(tris(id, q) <= b[k] * 1.03, `${id} ${q}: ${tris(id, q)} > ${b[k]}`);
  });
});

test('no glowing lime greens; the eucalyptus a grey-blue green, the jacaranda violet-blue, the redbud magenta-pink', () => {
  for (const id of NEW) { const [r, g, b] = rgb(RECIPE[id].leaf.b); if (!(g > r * 1.15 && g > b * 1.4)) continue; assert.ok(g <= 152, `${id} ${RECIPE[id].leaf.b}`); }
  const [er, eg, eb] = rgb(RECIPE.eucalyptus.leaf.b); assert.ok(eb > eg * 0.7 && eg - er < 30, 'a soft grey-green, not a fresh green');
  const [jr, jg, jb] = rgb(FLOWERS.jacaranda.colours.tip); assert.ok(jb > jr && jb > jg * 1.3, 'violet-blue');
  const [rr, rg, rb] = rgb(FLOWERS.redbud.colours.tip); assert.ok(rr > rg * 2 && rb > rg * 1.4, 'magenta-pink');
});

test('the shapes: a eucalyptus tall on a long clear trunk under an open dome about as wide as it is tall, a banyan and a jacaranda far wider than tall, a dogwood wider than tall, the cherry taller and narrower than the apple', () => {
  const eu = span('eucalyptus'), ba = span('banyan'), ja = span('jacaranda'), dw = span('dogwood'), ch = span('cherry'), ap = span('apple');
  assert.ok(eu.h > eu.w * 0.9, `eucalyptus ${eu.w.toFixed(1)} wide, ${eu.h.toFixed(1)} tall`);
  assert.ok(RECIPE.eucalyptus.axes[0].len > eu.h * 0.4, 'a long clear trunk');
  assert.ok(ba.w > ba.h * 1.6, `banyan ${ba.w.toFixed(1)} wide, ${ba.h.toFixed(1)} tall`);
  assert.ok(ja.w > ja.h * 1.3, `jacaranda ${ja.w.toFixed(1)} wide, ${ja.h.toFixed(1)} tall`);
  assert.ok(dw.w > dw.h * 1.0, `dogwood ${dw.w.toFixed(1)} wide, ${dw.h.toFixed(1)} tall`);
  assert.ok(ch.h > ap.h * 1.4 && ch.w / ch.h < (ap.w / ap.h) * 0.75, `cherry ${ch.w.toFixed(1)}x${ch.h.toFixed(1)}, apple ${ap.w.toFixed(1)}x${ap.h.toFixed(1)}`);
  assert.notEqual(RECIPE.cherry.wood.bark, RECIPE.apple.wood.bark, 'their own barks');
});

test('a banyan has pillar roots down to the ground and roots hanging from its limbs', () => {
  const p = growPlant(RECIPE.banyan, { quality: 'normal', ...quiet }), axes = RECIPE.banyan.axes;
  assert.ok(axes.some((a) => a.tag === 'pillar'), 'pillars');
  let low = 0; const R = RECIPE.banyan.axes[0].r0 * 3;
  for (let i = 0; i < p.vertices; i++) { const x = p.position[i * 3], y = p.position[i * 3 + 1], z = p.position[i * 3 + 2]; if (y < 0.3 && Math.hypot(x, z) > R) low++; }
  assert.ok(low > 20, `wood reaching the ground away from the trunk: ${low} vertices`);
  assert.ok(RECIPE.banyan.foliage.some((f) => f.type === 'strands' && f.cell === 'aerialRoots'), 'hanging roots');
});

test('a redbud flowers on bare wood: in flower it has almost no leaves, and its blossom sits on the twigs and the trunk; in summer it is in leaf', () => {
  const cards = (r, o) => growPlant(r, { quality: 'normal', ...quiet, ...o }).stats.parts.cards;
  const leavesInFlower = cards(RECIPE.redbud, {}) - cards({ ...RECIPE.redbud, foliage: [] }, {}), inSummer = cards(RECIPE.redbud, { bloom: 2 });          // (in flower the cards are mostly blossom: take the blossom alone away)
  assert.ok(RECIPE.redbud.flowers.surface && RECIPE.redbud.flowers.onWood);
  assert.ok(RECIPE.redbud.flowers.on.includes('trunk'), 'on the trunk too');
  assert.ok(leavesInFlower < inSummer * 0.15, `leaves in flower ${leavesInFlower}, in summer ${inSummer}`);
  const au = inAutumn(RECIPE.redbud, 0.6).leaf.b, [r, g, b] = rgb(au); assert.ok(r > b * 1.5 && g > b * 1.3, 'yellow in autumn');
});

test('a dogwood\'s flowers face up and its leaves turn a deep red-purple in autumn, with red berries; the pink one differs only in its flower', () => {
  assert.ok(RECIPE.dogwood.flowers.upBias >= 0.6);
  const [r, g, b] = rgb(inAutumn(RECIPE.dogwood, 0.9).leaf.a); assert.ok(r > g * 2.5 && b > g, 'red-purple');
  assert.ok(RECIPE.dogwood.flowers.fruit, 'berries');
  assert.equal(RECIPE.dogwoodPink.flowers.flower, 'dogwoodPink'); assert.deepEqual(RECIPE.dogwoodPink.axes, RECIPE.dogwood.axes);
});

test('in the wind the banyan\'s and the eucalyptus\'s trunks stay put while their outer branches move', () => {
  for (const id of ['banyan', 'eucalyptus']) {
    const { p } = span(id), H = RECIPE[id].axes[0].len * 0.8, R = RECIPE[id].axes[0].r0 * 2.6; let trunk = 0, outer = 0;
    for (let i = 0; i < p.vertices; i++) { const x = p.position[i * 3], y = p.position[i * 3 + 1], z = p.position[i * 3 + 2], r = Math.hypot(x, z), w = p.bendA[i * 4 + 3]; if (p.wind[i * 4 + 3] === 255 && y < H && r < R) trunk = Math.max(trunk, w); if (r > p.radius * 0.7) outer = Math.max(outer, w); }
    assert.ok(outer > trunk * 3, `${id}: trunk ${trunk.toFixed(3)}, outer ${outer.toFixed(3)}`);
  }
});

test('nothing floats, nothing through a flower: the new ones and the changed cherry and apple at the cheapest tier, the Map form, young, in flower and in leaf, and in autumn (the rest of the sweep is rigs/flora-joins/sweep.mjs)', () => {
  for (const id of [...NEW, 'cherry', 'apple']) for (const o of [{ quality: 'potato' }, { quality: 'map' }, { quality: 'normal', growth: 0.25 }, { quality: 'normal', bloom: 0.4 }, { quality: 'potato', bloom: 2 }]) {
    const c = joinCheck(RECIPE[id], o);
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${JSON.stringify(o)}`);
  }
  for (const id of ['redbud', 'dogwood', 'eucalyptus']) { const c = joinCheck(inAutumn(RECIPE[id], 0.8), { quality: 'potato', bloom: 2 }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} autumn`); }
});
