// what you build with your own hands starts by itself if there is power for it, once; and what a sign says of one that is dark
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeSwitchOn } from '../src/switchon.js?v=1';
import { makeBudget } from '../src/powersum.js?v=5';
function base(makes) {
  const B = makeBudget(), stand = { floodlight: [], alarm: [], turret: [], smelter: [] }; B.makes('try', { makes }); const P = { B, on: B.on, wants: B.wants, want: (id, yes) => B.want(id, yes) }, step = makeSwitchOn({ all: (k) => stand[k].filter((b) => b.built), power: () => P });
  return { B, stand, put(k, id, uses, onBoard = true) { stand[k].push({ id, built: true }); if (onBoard) B.uses(id, { uses }); }, run: (s) => { for (let i = 0; i < s * 20; i++) step(0.05); } };
}
test('one built by hand is on as soon as the board knows it, one that stood there already stays as it was left, another kind too', () => {
  const g = base(12); g.put('floodlight', 'b1', 3); g.run(1); g.put('alarm', 'b2', 2, false); g.put('smelter', 'b4', 2); g.run(1); assert.equal(g.B.on('b2'), false); g.B.uses('b2', { uses: 2 }); g.run(1); assert.equal(g.B.on('b2'), true); assert.equal(g.B.on('b1'), false); assert.equal(g.B.on('b4'), false);
  g.B.want('b2', false); g.run(9); assert.equal(g.B.on('b2'), false, 'switched off by hand it stays off');
});
test('with too little power it stays off, and nothing else goes dark for it', () => { const g = base(4); g.run(1); g.put('floodlight', 'b1', 3); g.run(1); g.put('turret', 'b2', 5); g.run(9); assert.equal(g.B.on('b1'), true); assert.equal(g.B.on('b2'), false); assert.equal(g.B.wants('b2'), false); });
test('the signs of the three ask why they are dark, and never just say "needs power"', () => { for (const f of ['lights.js', 'turret.js']) { const s = readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'); assert.ok(!/needs power/.test(s), f); assert.ok(/S\.whyOff\(b\)/.test(s), f); } });
