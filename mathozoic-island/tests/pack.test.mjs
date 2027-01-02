// which raptors come, from where and what for (packplan.js), and what a save keeps of the two gloves
import test from 'node:test'; import assert from 'node:assert/strict'; import { planOf } from '../src/packplan.js'; import { DANGER } from '../src/rules_danger.js';
const P = DANGER.pack2, off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
test('the same night is the same plan; the shares are as the rules say; neither on the first night', () => {
  let alone = 0, glove = 0, all = 0; for (let s = 0; s < 200; s++) for (let d = 1; d < 30; d++) { const o = { fence: true, gloves: 2 }, n = planOf(s, d, {}, o); assert.deepEqual(n, planOf(s, d, {}, o)); assert.ok(!(n.follow && n.glove)); if (d === 1) { assert.ok(!n.follow && !n.glove); continue; } all++; alone += n.follow; glove += n.glove; if (n.follow) assert.equal(n.n, 1); else assert.equal(n.n, null); }
  assert.ok(Math.abs(glove / all - P.glove.share) < 0.03, 'glove ' + glove / all); assert.ok(Math.abs(alone / all - P.alone.share * (1 - P.glove.share)) < 0.03, 'alone ' + alone / all);
});
test('nobody goes along a fence that is not there, and no glove is looked at where none hangs', () => { for (let s = 0; s < 300; s++) { const n = planOf(s, 5, {}, { fence: false, gloves: 0 }); assert.ok(!n.follow && !n.glove); } });
test('they remember: the same ones, the gap of last time first; after one was hurt from another side, and quietly', () => {
  for (let s = 0; s < 300; s++) { const a = planOf(s, 6, { ids: [7, 9], from: 1, gap: 2.5 }, { fence: true, gloves: 2 }); assert.deepEqual(a.ids, [7, 9]); assert.equal(a.from, undefined); if (!a.follow) { assert.equal(a.first, 2.5); assert.equal(a.quiet, false); }
    const b = planOf(s, 6, { ids: [7, 9], from: 1, gap: 2.5, hurt: true }, { fence: true }); assert.ok(b.quiet && !b.follow); assert.ok(off(b.from, 1) > 1.9, 'from ' + b.from); }
});
test('the one that has a glove comes for the other', () => { let n = 0; for (let s = 0; s < 300; s++) { const a = planOf(s, 6, { ids: [7, 9], thief: 9 }, { fence: true, gloves: 1 }); if (a.glove) { n++; assert.equal(a.ids[0], 9); } assert.ok(a.ids.includes(9)); } assert.ok(n > 50); });
