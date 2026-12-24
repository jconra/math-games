// The lights and fittings make sense: no light half buried, crossed or hidden, no pipe or cable that stops in mid-air (node --test
// labs/wormhole/tests/*.test.mjs). Each rule is shown the fault it is for, as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN } from '../plan.js';
import { building, SOCKET } from '../building.js';
import { hiddenLights, BURIED, boxOf } from '../stands.js';
import { LAMPS, placed, redAt } from '../emergency.js';
import { FLAG, DOORLIGHT, LADDERS } from '../rooms/hall.js';
const B = building(), all = B.rooms.flatMap((r) => r.pieces.map((p) => ({ ...p, room: r.id })));

test('no upright light on a rib or in a corner is buried behind a locker, a shelf or a machine', () => {
  const buried = (list) => hiddenLights(list).filter(([, k]) => k > BURIED).map(([p]) => p), relit = (p) => ({ ...p, variant: p.piece === 'rib' && p.variant === 'plain' ? 'strip' : p.variant === 'inside dark' ? 'inside' : p.variant });
  for (const r of B.rooms) assert.deepEqual(buried(r.pieces).map((p) => `${r.id}: ${p.piece} at ${p.cell}`), []);
  for (const id of ['closet', 'store', 'fab', 'hall']) assert.ok(buried(B.rooms.find((r) => r.id === id).pieces.map(relit)).length > 0, id);
  // (and a room still has some of them)
  for (const r of PLAN.rooms) assert.ok(B.rooms.find((q) => q.id === r.id).pieces.filter((p) => !p.deck && ((p.piece === 'rib' && p.variant === 'strip') || (p.piece === 'corner' && p.variant === 'inside'))).length >= 2, r.id);
});
test('the red lamps light the wall they hang on: as strongly near by as the wall below, and more than further off', () => {
  // (r from the glass on its own slant, the glass 0.106 m out from it; the wall below the slant is straight ahead of it, or nearly)
  const own = (r, S) => redAt(r, -0.106 / r, 0.106 / r, S), below = redAt(0.6, 0.4, 0.55);
  for (const r of [0.2, 0.3, 0.4, 0.5]) { assert.ok(own(r) > below * 0.4, r + ': ' + own(r) + ' beside ' + below); assert.ok(own(r) >= own(r + 0.3)); assert.ok(own(r, null) < below * 0.1 || r > 0.35, 'as it was, nothing at ' + r); }
  // (behind the wall it is still dark)
  assert.ok(redAt(0.5, -0.8, 0.5) < 1e-9);
});
test('the light strips under the machine room\'s ledge meet at each corner and stop there', () => {
  const L = all.filter((p) => p.piece === 'labLedge'), strip = (p, v = p.variant) => { const [a, b] = v.split(' ').slice(1).map(Number), c = [1, 0, -1, 0][p.turn], s = [0, 1, 0, -1][p.turn], Q = [[a, 0.63], [b, 0.71]].map(([x, z]) => [p.cell[0] + x * c + z * s, p.cell[1] - x * s + z * c]); return [Math.min(Q[0][0], Q[1][0]), Math.max(Q[0][0], Q[1][0]), Math.min(Q[0][1], Q[1][1]), Math.max(Q[0][1], Q[1][1])]; };
  const cross = (v) => { let n = 0, meet = 0; for (const a of L) for (const b of L) if (a.turn % 2 === 0 && b.turn % 2) { const p = strip(a, v), q = strip(b, v), x = Math.min(p[1], q[1]) - Math.max(p[0], q[0]), z = Math.min(p[3], q[3]) - Math.max(p[2], q[2]); if (x > 1e-6 && z > 1e-6) n++; else if (x > 0.07 && Math.abs(z) < 1e-6) meet++; } return [n, meet]; };
  assert.equal(L.length, 16); assert.deepEqual(cross(), [0, 4]); assert.deepEqual(cross('lit -0.98 0.98'), [4, 0]); assert.equal(all.filter((p) => p.piece === 'filler' && p.variant === 'ledge').length, 0);
});
test('the pipe up from every switch box and junction box ends in a socket on the wall, not in the slant', () => {
  const end = (p, v = p.variant) => { const [from, bend, own] = { breaker: [0.565, 0.055, 1.3], jbox: [0.43, 0.07, 1.2] }[p.piece], given = +v.split(' ')[1]; return p.off[1] + from + (given || own) + bend; }, P = all.filter((p) => ['breaker', 'jbox'].includes(p.piece));
  assert.ok(P.length >= 8); for (const p of P) assert.ok(end(p) + 0.045 < 2.485 && end(p) > 2.2, `${p.room}: ${p.piece} at ${p.cell} ends at ${end(p)}`); assert.ok(P.some((p) => end(p, 'x') > 2.52)); assert.ok(SOCKET < 2.485);
});
test('no ladder stands before a red lamp', () => {
  const near = (x, z) => LADDERS.some(([a, b]) => Math.abs(b - z) < 0.1 && Math.abs(a - x) < 0.8);
  for (const L of LAMPS) assert.ok(!near(L.x, L.z), `${L.x}, ${L.z}`); assert.ok(near(5, 10)); assert.ok(LAMPS.every((L) => placed(L).box.every(Number.isFinite)));
});
test('every end of a hallway cable tray is closed by a box', () => {
  const tray = all.filter((p) => p.piece === 'ceiling' && p.variant === 'tray').map((p) => { const c = [1, 0, -1, 0][p.turn], s = [0, 1, 0, -1][p.turn]; return [-1, 1].map((x) => [p.cell[0] + x * c - s, p.cell[1] - x * s - c].map((v) => Math.round(v * 100) / 100 + 0).join()); }), n = {}; for (const e of tray.flat()) n[e] = (n[e] || 0) + 1;
  // (two half trays side by side: an end that only those two share leads nowhere)
  const open = Object.keys(n).filter((e) => n[e] === 2).sort(), box = all.filter((p) => p.piece === 'hallTrayEnd').map((p) => p.cell.join()).sort(); assert.equal(open.length, 8); assert.deepEqual(box, open);
});
test('the green light over each door is seen past its hanging sign from along the hallway', () => {
  const seen = (F, x, z) => { let k = 0; for (let i = 0; i <= 10; i++) { const lx = DOORLIGHT.half * (i / 5 - 1), f = lx * x < 0 ? -lx / (x - lx) : -1; const Z = DOORLIGHT.z + (z - DOORLIGHT.z) * f, Y = 2.435 + (1.65 - 2.435) * f; if (f < 0 || !((Z > F.z0 && Z < F.z1 && Y > F.y0 && Y < F.y1) || (Z > 0.26 && Z < F.z0 && Y > F.arm && Y < F.arm + 0.06))) k++; } return k / 11; };
  for (const x of [-6, -4, -2.5, 2.5, 4, 6]) for (const z of [1, 2, 3]) assert.equal(seen(FLAG, x, z), 1, `${x}, ${z}`);
  assert.ok(seen({ z0: 0.5, z1: 1.7, y0: 2.2, y1: 2.65, arm: 2.36 }, 2.5, 3) < 0.9); assert.ok(FLAG.y0 > 2.1 && FLAG.z1 < 1.85, 'two of them face each other across the hall, 4 m wide');
});
test('the control room\'s fire extinguisher hangs clear of the light strip in the corner', () => {
  const p = all.find((q) => q.room === 'control' && q.piece === 'extinguisher'), x = p.cell[0] - (p.off?.[0] || 0); assert.ok(x + 0.11 < 2 - 0.36 - 0.2 && x - 0.11 > 0.62 + 0.3, 'at ' + x); assert.equal(boxOf(p), null);
});
