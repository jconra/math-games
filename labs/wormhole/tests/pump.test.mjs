// What the pump room promises (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, kept, sideOf } from '../plan.js';
import { building } from '../building.js';
import { boxOf } from '../stands.js';
import { MAINS } from '../rooms/pump.js';
const S = PLAN.sphere, B = building(), of = (id, piece) => B.rooms.find((r) => r.id === id).pieces.filter((p) => p.piece === piece), side = (p) => { const [x0, x1, z0, z1, y0, y1] = boxOf(p); return sideOf(S, x0, y0, z0, x1, y1, z1); };

test('the two mains go through the wall at one place, seen from either side of it', () => {
  const at = (id) => of(id, 'labCollar').map((p) => [p.variant, p.cell[0], p.off[1], p.cell[1]]).sort();
  assert.deepEqual(at('pump'), [['cold', MAINS.cold, MAINS.y, 6], ['warm', MAINS.warm, MAINS.y, 6]]); assert.deepEqual(at('machine'), at('pump'));
  // (and each side's collar looks into its own room)
  assert.deepEqual(['pump', 'machine'].map((id) => of(id, 'labCollar').map((p) => p.turn)), [[0, 0], [2, 2]]);
  for (const id of ['pump', 'machine']) { const [m, ...more] = of(id, 'labMain'); assert.ok(m && !more.length, id); assert.equal(m.variant, id); assert.deepEqual(m.cell, MAINS.from[id], id); }
});
test('the ball cuts the mains and one pump pair open; the tank and the wall crossing come through whole', () => {
  const pairs = of('pump', 'labPump').map(side); assert.equal(pairs.length, 3); assert.ok(pairs.includes(1) && pairs.includes(0), pairs.join());
  for (const [y, z] of [[MAINS.y, 7.27], [0.42, 6.72]]) assert.ok(kept(S, MAINS.cold, y, z) && !kept(S, -13, y, z), `the main ${y} m up`);
  const [t] = of('pump', 'labTank'); assert.equal(side(t), 1); assert.ok(Math.abs((boxOf(t)[0] + boxOf(t)[1]) / 2 - MAINS.warm) < 1e-6, 'the warm main comes down into the tank');
});
