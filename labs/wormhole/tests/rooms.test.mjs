// WHAT EVERY ROOM MUST KEEP, a room at a time, so a fault says which room it is in (node --test labs/wormhole/tests/*.test.mjs;
// only one room: --test-name-pattern "Pump room"). The rules themselves are in stands.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { PLAN } from '../plan.js';
import { building } from '../building.js';
import { ROOMS } from '../rooms/index.js';
import { clashes, crowded, sizeKnown } from '../stands.js';
import { LIGHTS, lightOf } from '../light.js';

const PLANNED = [...PLAN.rooms, PLAN.hall], B = building(), LAB = new URL('../', import.meta.url), T = (piece, x, z, variant, up = 0) => ({ piece, cell: [x, z], turn: 0, variant, off: [0, up, 0] });
test('every room of the plan has its own file, and no file is without a room', () => { assert.deepEqual(Object.keys(ROOMS).sort(), PLANNED.map((r) => r.id).sort()); assert.deepEqual(readdirSync(new URL('rooms/', LAB)).sort(), [...PLANNED.map((r) => r.id + '.js'), 'index.js'].sort()); });
for (const room of PLANNED) {
  const { pieces, things } = B.rooms.find((r) => r.id === room.id), file = `rooms/${room.id}.js`;
  test(`${room.name}: nothing hung on a wall stands in a post, a rib or a locker front`, () => { assert.deepEqual(clashes(pieces).map(([w, h]) => `${room.name}: ${h.piece} at ${h.cell} in a ${w.piece} ${w.variant}`), []); });
  test(`${room.name}: everything stands clear: on the floor or on a table, not in a wall, a rib, a doorway or another thing`, () => { assert.deepEqual(crowded(room, pieces), []); });
  // (a thing whose size is not known could stand anywhere unseen)
  test(`${room.name}: the size of everything in it is known`, () => { assert.ok(things.length > 0, file); assert.deepEqual(things.filter((p) => !sizeKnown(p)).map((p) => `${file}: ${p.piece} ${p.variant || ''}`), []); });
  // (between its own walls, but for what hangs on them)
  test(`${room.name}: its file places things in this room only`, () => { const R = room.outer || room; assert.deepEqual(things.filter((p) => p.cell[0] < R.x[0] || p.cell[0] > R.x[1] || p.cell[1] < R.z[0] || p.cell[1] > R.z[1]).map((p) => `${file}: ${p.piece} at ${p.cell}`), []); });
}
test('the rules do see each fault when it is there, and say which room it is in', () => {
  assert.equal(clashes([{ piece: 'wall', cell: [2, 9], turn: 3, variant: 'plain' }, { piece: 'screen', cell: [2, 9], turn: 3 }]).length, 1);
  const R = PLAN.rooms.find((r) => r.id === 'fab'), fab = B.rooms.find((r) => r.id === 'fab').pieces, said = (p) => crowded(R, [...fab, p]).join('; ');
  assert.match(said(T('makerFab', -13.6, 1.5, 'Fabricator')), /^Fabricator lab: .*in a wall/); assert.match(said(T('crate', -8, -5.5, 'small')), /in the rib/); assert.match(said(T('crate', -7.5, -0.5, 'small')), /stands in/); assert.match(said(T('labThing', -11.5, 0.5, 'mug', 0.76)), /in the air/); assert.match(said(T('labThing', -9.95, 3, 'clipboard 45', 0.76)), /over an edge/); assert.match(said(T('crate', -13.2, 0, 'small')), /way of the door/);
  assert.ok(!sizeKnown(T('nothing', 0, 0, 'plain')));
});
test('no two rooms bring a part or a view of the same name', () => { for (const k of ['parts', 'views']) { const all = Object.values(ROOMS).flatMap((r) => Object.keys(r[k] || {})); assert.equal(new Set(all).size, all.length, k + ': ' + all); } for (const r of Object.values(ROOMS)) for (const v of Object.values(r.views || {})) for (const after of [false, true]) { const [from, at, fov] = v.from(after); assert.ok(v.label && v.tip && from.length === 3 && at.length === 3 && fov > 20 && fov < 90, v.label); } });
test('every room has its saved light in a file of its own, and every zone of the building is in one of them', () => { assert.deepEqual(readdirSync(new URL('light/', LAB)).sort(), [...LIGHTS.map((id) => id + '.bake'), 'conf.room', 'conf-whole.room'].sort()); for (const r of B.rooms) assert.ok(LIGHTS.includes(lightOf(r.id)), r.id); assert.equal(lightOf('ceil:fab'), 'fab'); assert.equal(lightOf('door:fab'), 'fab'); assert.equal(lightOf('skin'), 'outside'); });
test('no module is loaded twice: each is asked for by one address everywhere, with a version', () => {
  const asked = {}; for (const f of readdirSync(LAB, { recursive: true }).filter((q) => /\.(js|html)$/.test(q))) for (const [, m, v] of readFileSync(new URL(f, LAB), 'utf8').matchAll(/(?:from |import |import\(|src=)['"]((?:\.{1,2}\/)*[\w./-]+\.js)(\?v=\d+)?['"]/g)) { const at = path.posix.join(path.posix.dirname(f), m); if (!at.startsWith('../') && !m.startsWith('three/')) (asked[at] ||= new Set()).add(v || 'none'); }
  assert.ok(Object.keys(asked).length > 25, Object.keys(asked).join()); for (const [m, v] of Object.entries(asked)) assert.ok(v.size === 1 && !v.has('none'), m + ': ' + [...v]);
});
