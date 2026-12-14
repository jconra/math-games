// FLORA VINES: five climbers (climbing ivy, wisteria in lilac and in white, grapevine, jungle liana, morning glory), each
// grown on what it is handed to climb (lib/support.js: a wall, a post, a library tree, wires and posts, a pergola, a rope
// hung between two trees), or, with nothing to climb, sprawled on the ground as a low heap. The rules they brought:
//   - a vine on a cottage wall or one tree costs no more than a small library tree (the redbud) at each tier
//   - no stem floats off its support or cuts through it, nothing it carries passes into it, at every tier and age
//   - a young vine is a few stems low on its support; an old one covers it
//   - nothing of a vine goes under the ground
//   - the seasons: its flowers, its grapes, its leaves turning and falling
//   nice -n 10 node --test labs/flora/tests/vines.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, joinCheck, woodOf } from '../lib/grow.js';
import { RECIPE, inAutumn } from '../lib/recipes.js';
import { exampleSupport, treeSupport, betweenTrees, onSupport, HEAP } from '../lib/support.js';

const quiet = { light: false };
const oak = treeSupport(woodOf(RECIPE.oak, { seed: 1 }));
const between = betweenTrees(woodOf(RECIPE.roundCrown, { seed: 1 }), woodOf(RECIPE.roundCrown, { seed: 2 }), { gap: 10 }).support;
const SUPPORTS = { wall: exampleSupport('wall'), post: exampleSupport('post'), tree: oak, wires: exampleSupport('wires'), fence: exampleSupport('fence'), strings: exampleSupport('strings'), pergola: exampleSupport('pergola'), hang: between, heap: HEAP };
const ON = { ivyClimbing: ['wall', 'post', 'tree', 'heap'], wisteria: ['pergola', 'wall', 'post', 'heap'], wisteriaWhite: ['pergola'], grapevine: ['wires', 'pergola', 'heap'], liana: ['hang', 'heap'], morningGlory: ['strings', 'fence', 'post', 'heap'] };
const REDBUD = { potato: 640, normal: 2400, gaming: 5600 }, MAP_MOST = 180;          // (a far vine: its main stems and a few big leaves, under twice a far tree's hundred)
const each = (fn) => { for (const id in ON) for (const k of ON[id]) fn(id, k, onSupport(RECIPE[id], SUPPORTS[k])); };

test('every vine is in the library, in its own family, and says what it climbs', () => {
  for (const id in ON) { const r = RECIPE[id]; assert.ok(r, id); assert.equal(r.family, 'Vines and climbers'); assert.ok(r.vine && r.vine.on.length, id + ' names its supports'); }
  assert.throws(() => onSupport(RECIPE.liana, SUPPORTS.wall), /does not grow on/);
});

test('the cost: no more than a small library tree at each tier, on each support', () => {
  each((id, k, r) => {
    for (const q of ['potato', 'normal', 'gaming']) { const t = growPlant(r, { quality: q, ...quiet }).triangles; assert.ok(t <= REDBUD[q] * 1.05, `${id} on ${k} at ${q}: ${t} > ${REDBUD[q]}`); }
    const m = growPlant(r, { quality: 'map', ...quiet }).triangles; assert.ok(m <= MAP_MOST, `${id} on ${k} at map: ${m}`);
    const p = growPlant(r, { quality: 'potato', ...quiet }).triangles, n = growPlant(r, { quality: 'normal', ...quiet }).triangles; assert.ok(p <= n, `${id} on ${k}: potato ${p} over normal ${n}`);
  });
});

test('on its support: no stem floats off it or cuts through it, nothing passes into it, at every tier', () => {
  each((id, k, r) => {
    for (const quality of ['potato', 'normal', 'gaming', 'map']) {
      const jc = joinCheck(r, { quality });
      assert.equal(jc.overAll, 0, `${id} on ${k} at ${quality}: a part off its wood`);
      assert.equal(jc.through.length, 0, `${id} on ${k} at ${quality}: ${JSON.stringify(jc.through[0])}`);
      const bad = jc.support.filter((s) => s.mm > 30);          // (a stem lying two or three centimetres off a curved trunk or a rafter, where a drawn piece cuts a corner, is not seen; more is)
      assert.equal(bad.length, 0, `${id} on ${k} at ${quality}: ${JSON.stringify(bad.slice(0, 3))}`);
    }
  });
});

test('at every age and season: still on its support and on its wood', () => {
  for (const [id, k] of [['ivyClimbing', 'wall'], ['wisteria', 'pergola'], ['grapevine', 'wires'], ['liana', 'hang'], ['morningGlory', 'strings']]) {
    const r = onSupport(RECIPE[id], SUPPORTS[k]);
    for (const growth of [0.15, 0.4, 0.7]) { const jc = joinCheck(r, { quality: 'normal', growth }); assert.equal(jc.overAll, 0, `${id} at ${growth}`); assert.equal(jc.support.filter((s) => s.mm > 30).length, 0, `${id} at ${growth}: ${JSON.stringify(jc.support[0])}`); }
    for (const bloom of [0, 0.5, 1.5, 1.95]) { const jc = joinCheck(r, { quality: 'normal', bloom }); assert.equal(jc.overAll, 0, `${id} bloom ${bloom}: ${JSON.stringify(jc.worst)}`); }
  }
});

test('young: a few stems low on its support; old: it covers it', () => {
  each((id, k, r) => {
    if (k === 'heap') return;
    const old = growPlant(r, { quality: 'normal', ...quiet }), young = growPlant(r, { quality: 'normal', growth: 0.15, ...quiet });
    assert.ok(young.height < old.height * 0.6 || (k === 'hang' && young.triangles < old.triangles * 0.6), `${id} on ${k}: young ${young.height.toFixed(2)} m of ${old.height.toFixed(2)}`);
    assert.ok(young.triangles < old.triangles, `${id} on ${k}: young costs ${young.triangles} of ${old.triangles}`);
    assert.ok(young.stats.parts.foliage + young.stats.parts.cards > 0, `${id} on ${k}: a young vine has leaves`);
  });
});

test('nothing goes under the ground', () => {
  each((id, k, r) => { for (const q of ['potato', 'normal']) { const p = growPlant(r, { quality: q, ...quiet }); assert.ok(p.floor > -0.1, `${id} on ${k} at ${q}: ${p.floor.toFixed(2)} m under`); } });
});

test('the seasons: flowers and fruit come and go, leaves turn and fall', () => {
  const heads = (id, k, o) => growPlant(onSupport(RECIPE[id], SUPPORTS[k]), { quality: 'normal', ...quiet, ...o }).stats.parts.heads;
  assert.ok(heads('wisteria', 'pergola', { bloom: 1 }) > 0, 'wisteria in flower');
  assert.ok(heads('grapevine', 'wires', { bloom: 1.5 }) > 0, 'grapes on the vine');
  assert.ok(heads('morningGlory', 'strings', { bloom: 1 }) > 0, 'morning glory in flower');
  for (const [id, k] of [['grapevine', 'wires'], ['wisteria', 'pergola']]) {
    const bare = growPlant(onSupport(inAutumn(RECIPE[id], 1), SUPPORTS[k]), { quality: 'normal', ...quiet }), summer = growPlant(onSupport(RECIPE[id], SUPPORTS[k]), { quality: 'normal', ...quiet });
    assert.ok(bare.stats.parts.foliage < summer.stats.parts.foliage * 0.2, `${id} bare in winter: ${bare.stats.parts.foliage} of ${summer.stats.parts.foliage}`);
  }
  assert.ok(RECIPE.ivyClimbing.leaf && !(RECIPE.ivyClimbing.leaf.autumn && RECIPE.ivyClimbing.leaf.autumn.drop), 'ivy is evergreen');
});
