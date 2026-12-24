// What the machine room promises (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN } from '../plan.js';
import { building } from '../building.js';
import { MAINS } from '../rooms/pump.js';
import { ROUND, POSTS } from '../rooms/machine.js';
const RAD = Math.PI / 180, room = building().rooms.find((r) => r.id === 'machine').pieces, foot = 2.66;

test('nothing round the column hides it from the control room: the rail crosses it no higher than its lowest coil', () => {
  const eye = PLAN.walk.eye;                               // (the lowest of the six coils reaches 0.8 m up, 1.5 m from the middle; the next starts there)
  for (const z of [PLAN.walk.inside.at(-1)[1], PLAN.window.z + 0.4, 9.4]) { const y = eye - (eye - ROUND.high) * (z - 1.5) / (z - ROUND.rail); assert.ok(y < 0.85, `from z = ${z} the rail stands ${y.toFixed(2)} m up the column`); }
  // (its lamps stand higher: none in front of the column's middle)
  for (const p of room.filter((q) => q.piece === 'labBeacon')) assert.ok(p.off[1] > 2.96 && Math.abs(p.cell[0]) > 4, 'the high lamps are up on the ledge, off to the sides');
});
test('the line lies outside the railing, both round the whole machine, with room to walk past', () => {
  const [a, b] = ROUND.line; assert.ok(ROUND.rail > foot + 0.5 && a > ROUND.rail + 0.2 && b > a); assert.ok(PLAN.rooms[0].x[1] - 0.4 - b > 1.2);
});
test('the railing\'s posts stand clear of the pipes that run in under it, and close enough together', () => {
  const q = Math.SQRT1_2, F = MAINS.foot;
  for (const d of POSTS) { const x = Math.cos(d * RAD) * ROUND.rail, z = Math.sin(d * RAD) * ROUND.rail; if (-x * q + z * q > 0) assert.ok(Math.abs((x + z) * q) > F.apart / 2 * Math.SQRT2 + 0.14 + 0.1, 'post at ' + d); }
  const all = POSTS.map((d) => (d + 360) % 360).sort((m, n) => m - n); all.forEach((d, i) => assert.ok(((all[(i + 1) % all.length] - d + 360) % 360) < 42, 'a long gap after ' + d));
});
