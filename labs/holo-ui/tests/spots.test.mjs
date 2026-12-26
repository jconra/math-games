// Where the loose things of the clearing lie (spots.js): node --test labs/holo-ui/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOSE, round } from '../spots.js?v=1';
import { SETS } from '../recipes.js?v=1';

test('every recipe of every set can be found in the clearing, twice over for the first tool, in less than a minute', () => {
  for (const S of Object.values(SETS)) { const flat = (id, n = 1) => S.of[id].flatMap(([p, c]) => (S.of[p] ? flat(p, c * n) : [[p, c * n]])); for (const id in S.of) assert.ok(round(flat(id)), S.name + ': ' + id); const two = round(flat(S.first, 2)); assert.ok(two && two.secs < 60); }
  assert.equal(round([['stone', 99]]), null);
});
test('nothing loose lies in the crate, the fire, the stump, the pile, a tree or another loose thing', () => {
  // (stage.js: its places and the ring round each that a walk slides along; that file draws, so the tests cannot load it)
  const solid = [[-2.2, -0.6, 0.72], [3.7, 0.6, 0.95], [-5.2, 1.2, 0.42], [-0.7, -4.6, 0.7], [1.3, -2.5, 0.34], [4.6, -5.6, 0.34], [-5.3, -3.6, 0.34], [-5.0, -1.0, 0.62]];
  LOOSE.forEach((p, i) => { for (const [x, z, r] of solid) assert.ok(Math.hypot(p.x - x, p.z - z) > r + 0.25, `${p.id} at ${p.x}, ${p.z}`); LOOSE.forEach((q, j) => { if (j > i) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.6, `${p.id} ${q.id}`); }); });
});
