// FLORA JUNGLE FIX: the bird of paradise remade (a clump of paddles, crane heads, no headless stalk), duckweed that
// reads as one even skin in a pond, a young mangrove that is a small bushy tree on stilt roots. The rules it brought:
// a frond's own stalk (`stalk: true` on a frond rule: the stalk drawn only while its leaf is), a petal turned about its
// length (`twist`), a modelled head drawn flat below a detail (`simpleBelow`), pads all one shade (`even`), and copies
// of a plant that differ less in shade (`copyVary`).
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant } from '../lib/grow.js';
import { RECIPE } from '../lib/recipes.js';
import { FLOWERS, FLOWER_SETTINGS } from '../lib/flower.js';
import { asPlant } from '../lib/flower.js';

const quiet = { light: false };

test('the bird of paradise: a clump of paddles, each on its own stalk, the stalk only drawn while its leaf is; cheaper than before', () => {
  const R = RECIPE.birdOfParadise;
  assert.ok(R.foliage.some((f) => f.stalk && f.cell === 'paddle'), 'paddles on their own stalks');
  for (const a of R.axes.filter((a) => a.tag === 'fan' || a.tag === 'stalk')) assert.ok(!a.keep, a.tag + ': a leaf stalk is not kept for its own sake');
  for (const q of ['potato', 'normal', 'gaming', 'map']) for (const seed of [1, 2, 3]) {
    const p = growPlant(R, { quality: q, seed, ...quiet });
    assert.ok(p.triangles <= ({ potato: 300, normal: 640, gaming: 668, map: 150 })[q], `${q} seed ${seed}: ${p.triangles}`);
    if (q !== 'map') assert.ok(p.stats.parts.foliage > 0 || p.stats.parts.cards > 0, q + ': it has leaves');          // (the map form keeps no tally of its parts)
  }
  const young = growPlant(R, { growth: 0.3, quality: 'normal', ...quiet }), grown = growPlant(R, { quality: 'normal', ...quiet });
  assert.ok(young.triangles < grown.triangles && young.stats.parts.foliage > 0, 'a young one is a few paddles');
});

test('the crane head: modelled at every tier, drawn flat below simpleBelow, its petals turned about their length (twist)', () => {
  const f = FLOWERS.birdOfParadise;
  assert.equal(f.modelFrom, 0); assert.ok(f.simpleBelow > 0);
  assert.ok(f.layers.every((l) => l.twist > 0), 'the crest petals stand on edge');
  assert.ok(FLOWER_SETTINGS.some((s) => s[0] === 'simpleBelow'), 'simpleBelow is a setting the Flower Maker shows');
  const lo = growPlant(asPlant('birdOfParadise'), { detail: 0.3, ...quiet }), hi = growPlant(asPlant('birdOfParadise'), { detail: 1, ...quiet });
  assert.ok(lo.stats.parts.heads > 0 && lo.stats.parts.heads < hi.stats.parts.heads, `flat below, bent above: ${lo.stats.parts.heads} < ${hi.stats.parts.heads}`);
  // a flower with no twist and no simpleBelow is drawn exactly as before (every other flower is checked against main by the rigs)
  for (const id of Object.keys(FLOWERS)) if (id !== 'birdOfParadise') assert.ok(!(FLOWERS[id].simpleBelow) && !(FLOWERS[id].layers || []).some((l) => l.twist), id + ' does not use the new options');
});

test('duckweed: one even skin (every pad one shade, lying flat and lit flat, copies close in shade), no shadow card', () => {
  const R = RECIPE.duckweed;
  assert.ok(R.foliage.some((f) => f.even), 'pads all one shade');
  assert.ok(R.copyVary < 0.3 && R.colourVary < 0.1, 'copies close in shade');
  assert.equal(R.shadow, false);
  for (const q of ['potato', 'normal', 'gaming']) {
    const p = growPlant(R, { quality: q, ...quiet });
    for (let i = 0; i < p.vertices; i++) {
      assert.equal(p.normal[i * 3 + 1], 127, 'lit flat, straight up');
      for (let k = 0; k < 3; k++) assert.equal(p.colA[i * 4 + k], p.colA[k], 'every pad one shade');
    }
  }
  const cost = growPlant(R, { quality: 'normal', ...quiet }).triangles; assert.ok(cost <= 40, 'no dearer: ' + cost);
});

test('a young mangrove is a small bushy tree on stilt roots, not a leafy column', () => {
  const R = RECIPE.mangrove, p = growPlant(R, { growth: 0.3, quality: 'normal', ...quiet });
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < p.vertices; i++) for (let k = 0; k < 3; k++) { const v = p.position[i * 3 + k]; mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); }
  const wide = Math.min(mx[0] - mn[0], mx[2] - mn[2]), tall = mx[1] - mn[1];
  assert.ok(wide > tall * 0.6, `as wide as a bush (${wide.toFixed(2)} wide, ${tall.toFixed(2)} tall)`);
  const props = R.axes.find((a) => a.tag === 'prop'); assert.ok((props.at ?? 0) <= 0.1, 'its stilt roots from the start');
  for (const q of ['potato', 'normal', 'gaming']) assert.ok(growPlant(R, { quality: q, ...quiet }).triangles <= ({ potato: 644, normal: 2400, gaming: 5600 })[q], q);
});
