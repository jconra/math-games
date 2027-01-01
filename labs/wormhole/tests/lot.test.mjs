// the car park before the front doors (lot.js): what stands in it stands in its bays, the way from the doors is free, and its bushes hide the flat land
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, statSync } from 'node:fs';
import { LOT, CARS, bayAt, bushes } from '../lotplan.js'; import { PLAN, FOOT } from '../plan.js';
const here = (f) => new URL('../' + f, import.meta.url), half = (c) => (Math.abs(Math.sin(c.turn)) > 0.7 ? [c.size[1] / 2, c.size[0] / 2] : [c.size[0] / 2, c.size[1] / 2]), box = (c) => { const [a, b] = half(c); return [c.x - a, c.x + a, c.z - b, c.z + b]; };
test('every car stands inside the lot, none in another, none in the lane', () => {
  const B = CARS.map(box); for (const [i, b] of B.entries()) { assert.ok(b[0] > LOT.x[0] && b[1] < LOT.x[1] && b[2] > LOT.z[0] && b[3] < LOT.z[1], 'car ' + i); assert.ok(b[1] < LOT.x[0] + LOT.deep + 0.2 || b[0] > LOT.x[1] - LOT.deep - 0.2, 'car ' + i + ' in the lane'); for (let k = 0; k < i; k++) { const q = B[k]; assert.ok(b[1] < q[0] || b[0] > q[1] || b[3] < q[2] || b[2] > q[3], `cars ${k} and ${i}`); } }
});
test('the path from the doors ends at the lot, at a bay with no car in it', () => {
  const door = PLAN.fronts.at(-1), m = (door.from + door.to) / 2, text = readFileSync(here('rooms/lobby.js'), 'utf8'), long = +/function path\(p\) \{\s*const L = ([\d.]+)/.exec(text)[1];
  assert.equal(LOT.walk, m); assert.equal(bayAt(0), m); assert.ok(Math.abs(door.at + long - LOT.x[0]) < 0.4); for (const f of FOOT) assert.ok(f.x[1] < LOT.x[0]);
  for (const c of CARS) { const b = box(c); assert.ok(b[0] > LOT.x[0] + LOT.deep || b[3] < m - 1.2 || b[2] > m + 1.2); }
});
test('the bushes: along the whole far end, higher than the eye of whoever looks out, off the asphalt, and the same every time', () => {
  const all = bushes(), far = all.filter((b) => b.x > LOT.x[1]); assert.deepEqual(all, bushes()); assert.ok(all.length > 50 && all.length < 140, String(all.length));
  for (let z = LOT.z[0]; z <= LOT.z[1]; z += 0.5) assert.ok(far.some((b) => Math.abs(b.z - z) < b.wide * 0.4 && b.y + b.high * 0.85 > 1.7), 'a gap at ' + z);
  for (const b of all) assert.ok(b.x > LOT.x[1] + 0.5 || b.z < LOT.z[0] - 0.5 || b.z > LOT.z[1] + 0.5);
});
test('its files are light', () => { let n = 0; for (const f of ['models/car.glb', 'models/truck.glb', 'models/bushes.webp']) n += statSync(here(f)).size; assert.ok(n < 620e3, String(n)); });
