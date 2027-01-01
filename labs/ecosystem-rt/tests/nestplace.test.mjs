// A wild one never lays in the water nor at its edge (behaviour.js nestPlace): a river along x = 0, eight metres wide.
import test from 'node:test'; import assert from 'node:assert/strict'; import { nestPlace } from '../behaviour.js';
const river = (half) => ({ island: true, canWalk: () => true, stretchAt: () => 1, depthAt: (x) => (Math.abs(x) < half ? 0.4 : 0) });
test('where she stands if it is dry all round; else the nearest dry place; and if there is none, she waits', () => {
  assert.deepEqual(nestPlace(river(4), { x: 20, y: 0, h: 0, m: 900 }), [20, 0]); for (const x of [0, 3, 4.5, 8]) { const p = nestPlace(river(4), { x, y: 0, h: 1, m: 900 }); assert.ok(Math.abs(p[0]) >= 9 - 0.1 && Math.hypot(p[0] - x, p[1]) < 16, `${x}: ${p}`); }
  assert.equal(nestPlace(river(400), { x: 0, y: 0, h: 0, m: 900 }), null); assert.ok(nestPlace({ ...river(4), depthAt: () => 1, island: false }, { x: 1, y: 2, h: 0, m: 9 }));
});
