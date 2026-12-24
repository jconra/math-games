// No lamp sinks into a wall: the ceiling's lamps, and the lamps and signs hung up on the walls and slants (node --test
// labs/wormhole/tests/*.test.mjs). tools/remake.mjs check asks the same of the drawn shapes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN } from '../plan.js';
import { building } from '../building.js';
import { overLamps, lampOf, clashes } from '../stands.js';
import { LAMPS, BODY, placed } from '../emergency.js';
const B = building(), of = (id) => ['', 'ceil:'].flatMap((k) => B.rooms.find((r) => r.id === k + id).pieces), say = (id, L) => L.map(([l, p, d]) => `${id}: the lamp at ${l.cell} has ${p.piece} at ${p.cell} ${d.toFixed(2)} m over its margin`);
const OLD = (p) => (p.piece === 'labCeiling' ? { ...p, piece: 'ceiling', variant: 'light', cell: p.cell[0] < -2 && p.cell[1] === 9 && p.cell[0] % 4 === -1 ? [p.cell[0], 7] : p.cell } : p.piece === 'labCeilbig' && (p.cell[0] + p.cell[1]) % 4 === 2 ? { ...p, piece: 'ceilbig', variant: 'light' } : p);

for (const r of [...PLAN.rooms, PLAN.hall]) test(`${r.name}: every ceiling lamp is on flat ceiling, clear of slants, ribs, beams and what hangs there`, () => {
  assert.ok(of(r.id).some(lampOf), 'no lamp'); assert.deepEqual(say(r.id, overLamps(of(r.id))), []);
  // (the lamps are the light of a room: it keeps one in at least every other 2 m square, but for those under the machine's head)
  const R = r.outer || r, n = of(r.id).filter(lampOf).length; if (r.id !== 'hall') assert.equal(n, Math.ceil((R.x[1] - R.x[0]) * (R.z[1] - R.z[0]) / 8) - (r.id === 'machine' ? 2 : 0));
});
test('the rule sees the lamps as they were, in the middle of their squares: one or more in every room', () => {
  for (const r of [...PLAN.rooms, PLAN.hall]) assert.ok(overLamps(of(r.id).map(OLD)).length > 0, r.id);
  assert.ok(overLamps([{ piece: 'ceiling', variant: 'light', cell: [0, 0], turn: 0 }, { piece: 'beam', cell: [0.5, 0], turn: 1 }]).length === 1);
});
// how far a lamp or sign goes into what it hangs by: behind its own wall or slant, into the next wall's slant, or into a rib
const FACE = 0.22, slantAt = (y) => Math.max(FACE, y - 2.3);
export function sunkIn(L, body = BODY[L.kind]) {
  const out = [], up = L.up || L.room === 'machine'; for (const [z, y] of body) { const d = (up ? FACE : slantAt(y)) - z; if (d > 0.003) out.push(`its back ${d.toFixed(3)}`); }
  const [x0, , z0, x1, , z1] = placed(L).box, top = Math.max(...body.map(([, y]) => y)), along = L.turn % 2 ? [z0, z1] : [x0, x1], r = L.room === 'hall' ? PLAN.hall.outer : PLAN.rooms.find((q) => q.id === L.room), ends = L.turn % 2 ? r.z : r.x;
  if (!up) for (const d of [ends[0] + slantAt(top) - along[0], along[1] - (ends[1] - slantAt(top))]) if (d > -0.02) out.push(`the next wall's slant ${d.toFixed(3)}`);
  if (['slant', 'wall'].includes(L.kind)) for (let s = ends[0] + 2; s < ends[1]; s += 2) if (along[0] < s + 0.15 && along[1] > s - 0.15) out.push('a rib at ' + s); return out;
}
test('no battery lamp or EXIT sign goes into a wall, a slant or a rib', () => {
  for (const L of LAMPS) assert.deepEqual(sunkIn(L), [], `${L.room} ${L.kind} at ${L.x}, ${L.z}`);
  // (as they were: the control room's lamp in the next slant, the hallway's two in ribs, the sign's box let into the slant)
  assert.match(sunkIn({ ...LAMPS[0], x: 1.35 }).join(), /next wall/); assert.match(sunkIn({ room: 'hall', side: 'e', kind: 'slant', x: 18, z: 2, turn: 3 }).join(), /rib/); assert.match(sunkIn(LAMPS[1], [[0.24, 2.525], [0.494, 2.525], [0.494, 2.755], [0.24, 2.755]]).join(), /its back/);
});
test('no sign, screen or clock hangs in a post of a metre-wide panel or in the post in a corner', () => {
  for (const r of B.rooms) assert.deepEqual(clashes(r.pieces).map(([w, h]) => `${r.id}: ${h.piece} at ${h.cell} in ${w.piece}`), []);
  const hall = of('hall').filter((p) => p.piece !== 'hallGuide'), guide = (x) => clashes([...hall, { piece: 'hallGuide', variant: 'south', cell: [17, 14], turn: 2, off: [17 - x, 1.62, 0] }]).filter(([w]) => w.piece === 'corner').length; assert.equal(guide(17), 1); assert.equal(guide(16.89), 0);
  assert.equal(clashes([{ piece: 'labWall1', variant: 'plain', cell: [1.5, 10], turn: 2 }, { piece: 'extinguisher', cell: [1.5, 10], turn: 2 }]).length, 1);
});
