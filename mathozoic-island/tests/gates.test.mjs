// A gate and who is in its way (src/gates.js): it never shuts through you, your partner or an animal; it waits, and shuts by itself when they are clear.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeGates, roundsOf } from '../src/gates.js'; import { makeFencing } from '../../labs/dino/fencing.js?v=10'; import { LOGS, logsIn, GATE } from '../../labs/dino/fence.js?v=7'; import { FENCES } from '../src/rules_things.js';
const L = { world: 400 }, land = { heightAt: () => 5, waterDepthAt: () => 0 }, none = () => ({ trunks: [], animals: [], boulders: [], pieces: [], stumps: [], fallen: [] });
// (a line along x from 0 to 20 with a gate two pieces wide from 8 to 12)
function yard() {
  const said = [], animals = []; let people = [[10, 6, 0.3], [30, 30, 0.3]]; const F = makeFencing({ L, near: none, ...land, post() {}, draw: async () => { throw new Error('nothing is drawn here'); } });
  const id = F.api.lay({ points: [[0, 0], [20, 0]], gates: [[4, 2]], look: 'palisade' }); F.api.build(F.api.run(id).pieces.map((p) => p.id)); const gate = () => F.api.run(id).pieces.find((p) => p.gate), G = makeGates({ isle: () => ({ fence: F.api, near: () => ({ animals }) }), people: () => people, played: (n) => said.push(n) });
  return { F, G, gate, said, animals, at: (a, b = [30, 30, 0.3]) => { people = [a, b]; } };
}
test('with nobody by it a gate opens and shuts at a key, each with its own sound once', () => {
  const Y = yard(); assert.equal(Y.gate().bays, 2); Y.G.step(0.1); assert.equal(Y.G.use(Y.gate(), [10, 6]), 'opens'); assert.ok(Y.gate().open); assert.equal(Y.G.use(Y.gate(), [10, 6]), 'shuts'); assert.ok(!Y.gate().open); assert.deepEqual(Y.said, ['gate opens', 'gate shuts']);
});
for (const [name, put, who] of [['you', (Y) => Y.at([10, 0, 0.3]), 'you'], ['your partner', (Y) => Y.at([10, 6, 0.3], [9, 0.2, 0.3]), 'partner'], ['an animal, however long', (Y) => { Y.animals.push({ x: 10, z: 3.4, heading: 0, half: 3.2, wide: 2, air: 0 }); }, 'animal']]) test('it waits for ' + name + ' in its gateway, and shuts by itself when the way is clear', () => {
  const Y = yard(); Y.G.step(0.1); Y.G.use(Y.gate(), [10, 6]); put(Y); assert.equal(Y.G.use(Y.gate(), [10, 6]), 'waits'); assert.equal(Y.G.waits(Y.gate().id), who); assert.ok(Y.gate().open); for (let i = 0; i < 20; i++) Y.G.step(0.1); assert.ok(Y.gate().open, 'shut through them'); assert.equal(Y.said.length, 1);
  Y.at([10, 12, 0.3]); Y.animals.length = 0; for (let i = 0; i < 5; i++) Y.G.step(0.1); assert.ok(!Y.gate().open); assert.equal(Y.G.waits(Y.gate().id), null); assert.deepEqual(Y.said, ['gate opens', 'gate shuts']);
});
test('a gate that waits stays open if you ask again; one that flies over is in nobody\'s way', () => {
  const Y = yard(); Y.G.step(0.1); Y.G.use(Y.gate(), [10, 6]); Y.at([10, 0, 0.3]); assert.equal(Y.G.use(Y.gate(), [10, 0]), 'waits'); assert.equal(Y.G.use(Y.gate(), [10, 0]), 'stays'); Y.at([10, 9, 0.3]); for (let i = 0; i < 9; i++) Y.G.step(0.1); assert.ok(Y.gate().open);
  Y.animals.push({ x: 10, z: 0, heading: 0, half: 1, wide: 1, air: 12 }); assert.equal(Y.G.use(Y.gate(), [10, 9]), 'shuts');
});
test('a leaf on its way is told who is by it, a long animal as a row of rounds as long as it is', () => {
  const Y = yard(); Y.G.step(0.1); assert.equal(typeof Y.F.api.bodies, 'function'); Y.animals.push({ x: 10, z: 2, heading: Math.PI / 2, half: 3, wide: 2, air: 0 }); assert.ok(Y.F.api.bodies(Y.gate()).length >= 6);
  const R = roundsOf({ x: 0, z: 0, heading: Math.PI / 2, half: 3, wide: 2 }); assert.ok(Math.abs(Math.min(...R.map((q) => q[0])) + 3) < 1e-9 && Math.abs(Math.max(...R.map((q) => q[0])) - 3) < 1e-9); for (let i = 1; i < R.length; i++) assert.ok(R[i][0] - R[i - 1][0] <= 1 + 1e-9);
});
test('the pointed logs that stand in a piece are three for each log it takes, and no thicker than a log is', () => { assert.equal(logsIn(2), 3 * FENCES.wood.wood); assert.ok(GATE.wide > 1.4 && LOGS.first < LOGS.last); });
test('nothing grows where a piece stands, nor in a gateway; where one has been taken down it may', () => {
  const strips = []; const F = makeFencing({ L, near: none, ...land, post() {}, bare: (l) => { strips.push(l); }, draw: async () => { throw new Error('x'); } }), id = F.api.lay({ points: [[0, 0], [20, 0]], gates: [[4, 2]], look: 'palisade' }), P = F.api.run(id).pieces; F.update(0.1, null); assert.equal(strips.at(-1).length, 0); F.api.build(P.map((p) => p.id)); F.update(0.1, null);
  assert.equal(strips.at(-1).length, P.length); assert.ok(F.covers(3, 0.5)); assert.ok(!F.covers(3, 2)); assert.ok(F.covers(10, 1.9), 'a tree would come up in the gateway'); F.api.takeDown([P[1].id]); F.update(0.1, null); assert.equal(strips.at(-1).length, P.length - 1); assert.ok(!F.covers(3, 0.5, 0));
});
test('while the plants are not there yet the strips are asked for again, each time, until they are taken (the lab runs its frames before its plants are in)', () => {
  let there = false; const strips = []; const F = makeFencing({ L, near: none, ...land, post() {}, bare: (l) => { if (!there) return false; strips.push(l); return true; }, draw: async () => { throw new Error('x'); } });
  F.update(0.1, null); F.update(0.1, null); assert.equal(strips.length, 0); there = true; F.clears(true); assert.equal(strips.length, 1); F.update(0.1, null); assert.equal(strips.length, 1, 'taken once, and not told again while nothing changes');
});
