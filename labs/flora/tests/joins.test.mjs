// FLORA JOINS: nothing floats and no stem goes through a flower. Every plant in the library, and every named flower
// grown as a plant, is grown as it is drawn at the usual settings and checked by joinCheck (lib/grow.js): each part's
// foot (a side stem, a leaf, a leaf mass, a head, a willow's strand, a fruit) must be on the drawn surface of what
// carries it, at rest and at the wind's strongest lean, within JOIN_TOL; no drawn stem may pass through a flower head
// or across a single leaf's blade; no stalk may stand bare where its flower was left out.
// The slow full sweep (every quality step and triangle budget, young to grown, bud to seed, three seeds) is the rig
// ~/pw/space-math/rigs/flora-joins/sweep.mjs.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinCheck, strandCheck, JOIN_TOL } from '../lib/grow.js';
import { RECIPES } from '../lib/recipes.js';
import { FLOWERS, asPlant } from '../lib/flower.js';

const PLANTS = [...RECIPES.map((r) => [r.id, r]), ...Object.keys(FLOWERS).map((k) => ['flower:' + k, asPlant(k)])];
const say = (c) => [
  ...c.gaps.filter((g) => g.gap > g.tol && !g.laid).slice(0, 3).map((g) => `${g.kind} on ${g.on || g.tag} ${(g.gap * 1000).toFixed(1)}mm from its wood${g.wind ? ' in the wind' : ''}${g.undrawn ? ' (wood not drawn)' : ''}`),
  ...c.through.slice(0, 3).map((t) => `${t.what} ${t.tag} pierced by ${t.by}${t.own ? ' (its own)' : ''}`),
  ...(c.bareStalks ? [`${c.bareStalks} bare stalks`] : []),
].join('; ');

for (const quality of ['normal', 'gaming']) {
  test(`every plant at ${quality}: every part on what carries it, no stem through a flower or a leaf, no bare stalk`, () => {
    const bad = [];
    for (const [id, r] of PLANTS) {
      const c = joinCheck(r, { quality });
      if (c.overAll || c.through.length || c.bareStalks) bad.push(`${id}: ${say(c)}`);
    }
    assert.deepEqual(bad, [], bad.length + ' plants with a join out:\n' + bad.join('\n'));
  });
}

test('the marsh marigold\'s stems and the sunflower\'s head (the game\'s maker, FLORA JOINS): every stem on its parent and the head on its stem, at every quality step, in the wind too', () => {
  for (const id of ['marshMarigold', 'sunflower']) for (const quality of ['gaming', 'normal', 'potato']) for (const seed of [1, 2, 3]) {
    const r = RECIPES.find((x) => x.id === id), c = joinCheck(r, { quality, seed });
    assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${id} ${quality} seed ${seed}: ${say(c)}`);
    assert.ok(c.parts > 0, `${id}: nothing checked`);
  }
});

test('the checker sees a join that is out: a stem moved off its parent is found, and so is a stem through a head', () => {
  assert.ok(JOIN_TOL.abs > 0 && JOIN_TOL.abs < 0.005, 'the tolerance is a millimetre or two');
  const r = RECIPES.find((x) => x.id === 'marshMarigold'), c = joinCheck(r, { quality: 'gaming', test: { lift: 0.05, pierce: true } });
  assert.ok(c.overAll > 0, 'a stem lifted 5 cm off its parent is a gap');
  assert.ok(c.through.length > 0, 'a stem run on through the head is found');
});

test('a weeping willow\'s strands (WILLOW, folded into the joins): every strand hangs from wood that is drawn, at every tier and age', () => {
  const r = RECIPES.find((x) => x.id === 'willow');
  for (const q of ['potato', 'normal', 'gaming']) for (const g of [0.3, 0.6, 1]) {
    const s = strandCheck(r, q, 1, g); assert.equal(s.floating, 0, `willow ${q} at ${g}: ${s.floating} strands floating`);
    const c = joinCheck(r, { quality: q, growth: g }); assert.equal(c.over.strand || 0, 0, `willow ${q} at ${g}: ${say(c)}`);
  }
});
