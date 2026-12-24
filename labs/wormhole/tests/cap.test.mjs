// What the capacitor room promises (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, sideOf } from '../plan.js';
import { building } from '../building.js';
import { boxOf } from '../stands.js';
import { BARS } from '../rooms/cap.js';
const S = PLAN.sphere, cap = building().rooms.find((r) => r.id === 'cap').pieces, of = (piece) => cap.filter((p) => p.piece === piece), side = (p) => { const [x0, x1, z0, z1, y0, y1] = boxOf(p); return sideOf(S, x0, y0, z0, x1, y1, z1); }, near = (a, b) => assert.ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6), `${a} is not ${b}`);

test('the capacitors by the door stand where the ball opens them; the bank behind the cage is whole', () => {
  const all = of('labCap'), door = all.filter((p) => p.cell[0] > 10), bank = all.filter((p) => p.cell[0] < 10);
  near(door.map((p) => (boxOf(p)[2] + boxOf(p)[3]) / 2), [-4.9, -3.7, -2.5, 2.5, 3.7, 4.9]); for (const p of door) near([boxOf(p)[1]], [12.01]); assert.ok(door.filter((p) => side(p) === 0).length >= 4);
  assert.equal(bank.length, 8); for (const p of bank) assert.equal(side(p), 1, p.cell.join());
});
test('the cage shuts off the whole bank: from wall to wall, in front of every capacitor of it, a person\'s way behind it', () => {
  const [c] = of('labCage'), R = PLAN.rooms.find((r) => r.id === 'cap'); const [x0, , z0, z1] = boxOf(c); assert.ok(z0 < R.z[0] + 0.4 && z1 > R.z[1] - 0.4);
  for (const p of of('labCap').filter((q) => q.cell[0] < 10)) assert.ok(x0 - boxOf(p)[1] > 0.7, p.cell.join());
  assert.equal(of('labWarn').filter((p) => p.turn === c.turn).length, 2, 'a warning each side of the gate');
});
test('the copper bars leave this room where they come into the machine room (machines.js: power)', () => {
  const src = readFileSync(new URL('../machines.js', import.meta.url), 'utf8'), power = src.slice(src.indexOf('function power(')), num = (re) => power.match(re).slice(1).map(Number), [g] = of('labGland');
  assert.deepEqual(num(/bars = \[(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\]/), BARS.x); assert.deepEqual(num(/y = s < 0 \? ([\d.]+) :/), [BARS.y]);
  near(num(/y - ([\d.]+), y \+ [\d.]+, z - ([\d.]+)/).map((q) => q * 2), [BARS.high, BARS.wide]); assert.deepEqual(num(/y - ([\d.]+), y \+ [\d.]+, -([\d.]+),? ?[\d.]*, \{ r: 0.02 \}\); p.slab\('yellow', wall/), [BARS.plate[1], BARS.plate[0]]);
  assert.equal(g.cell[1] - (g.off?.[0] || 0), 0);
});
