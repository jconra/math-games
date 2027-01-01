// The robot miner's sums and its question (minerwork.js, minersum.js, rules_miner.js): node --test mathozoic-island/tests/miner.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { standAt, workIn, late, spotAt, tick, heap } from '../src/minerwork.js';
import { askTake } from '../src/minersum.js';
import { MINER as R } from '../src/rules_miner.js';
import { BUILDINGS, RECIPES } from '../src/rules_things.js?v=11';
import { toWorld, toOwn } from '../../labs/dino/footprint.js?v=2';
import { HOLDS } from '../../labs/dino/ore.js';
import { moved } from '../src/stationsum.js';
import { readFileSync } from 'node:fs';

const seeded = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
// (a flat face of rock, `out` metres out of the middle, looking any way; the spot `along` metres on)
const rock = (heading, along = 0, out = 1.3) => ({ x: 40 + Math.cos(heading) * along, z: -25 - Math.sin(heading) * along, y: 3.8, heading, left: 400, face: (b) => { const c = Math.cos(b - heading); return c < 0.3 ? 0 : out / c; } });
test('it stands with its front to the rock, whichever way that looks, as far from it as its arm wants, and the spot a little to its left', () => {
  for (let h = -3; h < 3.2; h += 0.37) {
    const s = rock(h), b = standAt(s), body = toWorld(b, R.aside, 0), d = (body[0] - s.x) * Math.sin(h) + (body[1] - s.z) * Math.cos(h); assert.ok(Math.abs(d - 1.3 - R.reach) < 1e-9, 'its middle is not `reach` from the face'); assert.ok(toOwn(b, s.x, s.z)[1] < -R.reach, 'the rock is not before it');
    assert.ok(Math.abs(workIn(b, s) - toOwn(b, s.x, s.z)[0]) < 1e-9); assert.ok(workIn(b, s) < R.aside && !late(b, s));
  }
});
test('the groove goes on: it steps after it once it has gone `moves`, not before, and stands as at first', () => {
  for (const h of [0.4, 2, -2.6]) { let b = standAt(rock(h)), steps = 0, last = 0; for (let a = 0; a < 3; a += 0.01) { const s = rock(h, a); assert.ok(Math.abs(workIn(b, s) - R.aside) < R.moves / 2 + 0.011, 'the spot is out of its reach'); if (late(b, s)) { if (steps) assert.ok(Math.abs(a - last - R.moves) < 0.021); steps++; last = a; b = standAt(s); assert.ok(!late(b, s)); } } assert.equal(steps, Math.floor(3 / R.moves)); }
});
test('a spot on the seam lies on the rock, as far along it and as high as was asked; none where there is no rock', () => {
  const s = rock(1.1); for (const off of [-0.2, 0, 0.3]) for (const up of [-0.15, 0.1]) { const p = spotAt(s, off, up), dx = p.x - s.x, dz = p.z - s.z; assert.ok(Math.abs(dx * Math.sin(1.1) + dz * Math.cos(1.1) - 1.3) < 1e-9); assert.ok(Math.abs(dx * Math.cos(1.1) - dz * Math.sin(1.1) - off) < 1e-9); assert.equal(p.y, s.y + up); } assert.equal(spotAt({ ...s, face: () => 0 }, 0, 0), null);
});
test('one piece for each minute it has power, however long the frames are; none without power, none once the box is full or the rock is empty', () => {
  for (const dt of [1 / 60, 0.05, 1.7]) { const d = {}; let n = 0; for (let t = 0; t < R.secs * 5 + dt; t += dt) n += tick(d, dt, { on: true, left: 400 }); assert.equal(n, 5); assert.equal(d.n, 5); }
  const off = {}; assert.equal(tick(off, 600, { on: false, left: 400 }), 0); assert.ok(!off.n && !off.t); assert.equal(tick({}, R.secs * 9, { on: true, left: 4 }), 4); assert.equal(tick({}, 600, { on: true, left: 0 }), 0);
  const full = { n: R.bin - 2 }; assert.equal(tick(full, R.secs * 9, { on: true, left: 400 }), 2); assert.equal(full.n, R.bin); assert.equal(full.t, 0); assert.equal(tick(full, R.secs * 9, { on: true, left: 400 }), 0);
});
test('its place lasts it for hours, and its box has room for each piece, none lying in another', () => {
  assert.ok(HOLDS * R.secs / 3600 > 6, '"usable at a site for a long time"'); assert.equal(heap.length, R.bin); assert.equal(BUILDINGS.miner.uses, 2); for (let i = 0; i < heap.length; i++) for (let k = 0; k < i; k++) assert.ok(Math.hypot(heap[i].x - heap[k].x, heap[i].y - heap[k].y, heap[i].z - heap[k].z) > 0.09, i + ' in ' + k); for (const h of heap) assert.ok(Math.abs(h.x) < 0.27 && Math.abs(h.z) < 0.48);
});
test('the question at its box, at every step and for every load: four different answers, the right one by the numbers given, and help that never says it', () => {
  const kinds = new Set(); let asked = 0; for (const [id, bar] of [['ore', 'iron'], ['copperore', 'copper'], ['sulfur', null]]) for (const grade of [0, 10, 20, 30, 40, 50]) for (let n = 1; n <= R.bin; n++) for (const left of [400, 337, 12]) {
    const B = bar && { id: bar, of: RECIPES.find((r) => r.at === 'smelter' && r.id === bar).of[id] }, Q = askTake({ n, bin: R.bin, id, left, bar: B }, { grade, rand: seeded(n * 31 + grade + left) }); kinds.add(Q.sum); asked++;
    assert.equal(Q.answers.length, 4, Q.text); assert.equal(new Set(Q.answers).size, 4, Q.text); assert.ok(Q.answers.includes(Q.right)); assert.ok(Q.answers.every((v) => Number.isInteger(v) && v >= 0), Q.text + Q.answers); assert.equal(Q.whys[Q.answers.indexOf(Q.right)], null); assert.ok(Q.lines.every((l) => l.length <= 100), Q.lines.join('|')); assert.doesNotMatch(Q.text, /undefined|NaN/);
    const lb = +(/weighs (\d+)/.exec(Q.text) || [])[1], want = { count: n, tens: n - n % 10, less: n - 10, till: R.bin - n, bars: B && n / B.of, weight: n * lb, lasts: Math.ceil(left / 60) }[Q.sum]; assert.equal(Q.right, want, Q.text);
    const last = Q.help[Q.help.length - 1]; assert.ok(last.last && /\?$/.test(last.sum), Q.sum + ': ' + last.sum); for (const h of Q.help) assert.ok(!new RegExp('(=|→)\\s*' + Q.right + '\\b').test(h.sum || '') && !new RegExp('(is|are|makes?|left) ' + Q.right + '\\b').test(h.say || ''), Q.sum + ' says it: ' + h.say + ' ' + h.sum);
  }
  assert.ok(asked > 3000); assert.deepEqual([...kinds].sort(), ['bars', 'count', 'lasts', 'less', 'tens', 'till', 'weight']);
});
test('its light moved to another seam: it belongs to that one, and to the first no longer', () => {
  const b = { x: 1, z: 2, turn: 0, data: { site: 'o9' } }; assert.equal(moved(b, { x: 90, z: 60, turn: 1 }), b); assert.deepEqual(b, { x: 90, z: 60, turn: 1, data: {} }); assert.match(readFileSync(new URL('../src/stations.js', import.meta.url), 'utf8'), /function move\(b, x, z, turn\) \{[^\n]*moved\(b, \{ x, z, turn \}\)/, 'and the plan moves a light by it');
});
