// Something at the wall (src/clawed.js): what is said of it and where, and that each blow is seen and heard once.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { makeClawed, sideOf, wordsOf, madeOf } from '../src/clawed.js?v=1'; import { DANGER } from '../src/rules_danger.js?v=1';

test('which side of you it is, by the way you look, as the hands of a person facing that way are', () => {
  assert.equal(sideOf(0, 9, 0), ''); assert.equal(sideOf(0, -9, 0), 'behind you'); assert.equal(sideOf(-9, 0, 0), 'on your right'); assert.equal(sideOf(9, 0, 0), 'on your left'); assert.equal(sideOf(9, 0, Math.PI / 2), ''); assert.equal(sideOf(0, 9, Math.PI / 2), 'on your right'); assert.equal(sideOf(0, 9, 2 * Math.PI), '');
  assert.equal(wordsOf(true, ''), 'Something is at the gate'); assert.equal(wordsOf(false, 'behind you'), 'Something is at the wall, behind you'); assert.equal(madeOf('stone'), 'stone'); assert.equal(madeOf('stone', true), 'wood'); assert.equal(madeOf('iron'), 'steel'); assert.equal(madeOf('palisade'), 'wood');
});
test('claws, a leap and a weight are each seen and heard once, splinters on both faces of a wall of logs and only dust on stone; the words come once a while, with a line that is recorded; what is far off is not told', () => {
  const run = (look, off = 6) => {
    const log = { puffs: [], sounds: [], words: [], lines: [], struck: [] }, wall = { id: 'f1.0', a: [-1, 0, 0], b: [1, 0, 0], look, gate: false, tall: 2.3 }, bits = { puff: (o) => log.puffs.push(o) };
    const G = { isle: { felled: { bits }, heightAt: () => 0, fence: { wall: () => wall, struck: (id, o) => { log.struck.push(o); return { ...wall, at: [0, 0, 0], n: [0, -1] }; } } }, sounds: { play: (n) => log.sounds.push(n) }, carry: { word: (w) => log.words.push(w) }, me: { pos: { x: 0, y: 0, z: -off } }, view: { yaw: Math.PI } };
    const W = makeClawed(G, { M: { of: () => ({ x: 0, z: 1.3 }) }, line: (n) => log.lines.push(n) }); return { log, W };
  };
  const { log, W } = run('palisade'); assert.equal(W.heard, null); for (const what of ['claw', 'rake', 'rake', 'top', 'lands']) assert.ok(W.on({ what, id: 7, piece: 'f1.0', x: 0, z: 1.3 }), what); assert.ok(!W.on({ what: 'leant' }) && !W.on({ what: 'edge' }));
  assert.equal(log.struck.length, 3); assert.equal(log.sounds.length, 3); assert.deepEqual(log.words, ['Something is at the wall, behind you']); assert.deepEqual(log.lines, ['behind you']); assert.ok(log.struck.every((o) => o.from[1] === 1.3)); for (const s of [1, -1]) assert.ok(log.puffs.some((p) => p.chips > 5 && Math.sign(p.at[2]) === s)); assert.ok(W.heard); W.step(DANGER.clawed.looks + 1); assert.equal(W.heard, null);
  const L = readFileSync(new URL('../src/sounds.js', import.meta.url), 'utf8'); for (const n of ['behind you', 'what was that']) assert.ok(L.includes(`'${n}': '`), n); const S = run('stone'); S.W.on({ what: 'rake', id: 7, piece: 'f1.0' }); assert.ok(S.log.puffs.length && S.log.puffs.every((p) => p.chips <= 2)); const F = run('palisade', 200); F.W.on({ what: 'claw', id: 7, piece: 'f1.0' }); assert.equal(F.log.words.length, 0);
  const B = run('palisade'); B.W.on({ what: 'lean', id: 9, piece: 'f1.0' }); assert.deepEqual([B.log.words, B.log.lines, B.log.struck.length], [['Something is at the wall, behind you'], ['behind you'], 1], 'the big one\'s weight is told as claws are'); assert.ok(B.log.struck[0].hold > 1);
  const g = run('palisade'); g.W.gives('f1.0', { id: 9 }); assert.ok(g.log.struck[0].topple > 1);
});
