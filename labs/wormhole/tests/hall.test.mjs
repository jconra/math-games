// The hallway: its windows, its signs, the lines on its floor, the lockers bolted to its wall, the way up to the roof, what its west
// side has of its own
// (node --test labs/wormhole/tests/*.test.mjs). How it looks is looked at, not tested.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, kept, roomOf } from '../plan.js';
import { building, HATCHES, WELL } from '../building.js';
import { PORTALS } from '../see.js';
import { crowded, boxOf } from '../stands.js';
import { LINES, LADDERS, REACH } from '../rooms/hall.js';
import { ROOM_SIGNS, SCREENS, TESTS } from '../words.js';
const B = building(), at = (id) => B.rooms.find((r) => r.id === id).pieces, HALL = at('hall'), of = (piece) => HALL.filter((p) => p.piece === piece), H = PLAN.hall, S = PLAN.sphere;
const EYE = 1.65;
// (a piece's cell is on the half metre; the rest of its place is its nudge, in its own turned frame)
const spot = ({ cell, turn, off: o = [0, 0, 0] }) => { const c = [1, 0, -1, 0][turn], s = [0, 1, 0, -1][turn]; return [cell[0] + o[0] * c + o[2] * s, cell[1] - o[0] * s + o[2] * c]; };

test('the hallway looks into the fabricator lab and the capacitor room: a window from each side, at eye height, clear of the doors, and nothing else of the wall where it is', () => {
  assert.deepEqual(PLAN.windows.map((w) => w.room).sort(), ['cap', 'fab']); assert.ok(PLAN.pane.y[0] < EYE - 0.4 && PLAN.pane.y[1] > EYE + 0.4);
  for (const w of PLAN.windows) {
    const in2 = (p) => { const [s, d] = w.ax === 'x' ? p.cell : [p.cell[1], p.cell[0]]; return Math.abs(d - w.at) < 0.01 && s > w.from + 0.01 && s < w.to - 0.01; }, R = roomOf(w.room);
    for (const id of ['hall', w.room]) { const here = at(id).filter(in2); assert.equal(here.filter((p) => p.piece === 'hallWindow').length, 1, id); assert.deepEqual(here.filter((p) => ['wall', 'labWall1', 'rib', 'labCore'].includes(p.piece)).map((p) => id + ' ' + p.piece + ' at ' + p.cell), []); }
    assert.notEqual(at('hall').filter(in2).find((p) => p.piece === 'hallWindow').turn, at(w.room).filter(in2).find((p) => p.piece === 'hallWindow').turn);
    for (const [x, z, o] of PLAN.doors) if ((o === 'h') === (w.ax === 'x') && Math.abs((o === 'h' ? z : x) - w.at) < 0.01) { const s = o === 'h' ? x : z; assert.ok(s + 1 <= w.from + 0.01 || s - 1 >= w.to - 0.01, 'a door in the window'); }
    const side = w.ax === 'x' ? R.x : R.z; assert.ok(w.from >= side[0] + 0.99 && w.to <= side[1] - 0.99 + 1);
  }
});
test('what is behind the hallway\'s windows is drawn when a person looks through them', () => {
  for (const w of PLAN.windows) { const p = PORTALS.filter((q) => !q.door && q.a === 'hall' && q.b === w.room); assert.equal(p.length, 1, w.room); const [[x0, y0, z0], [x1, y1, z1]] = p[0].box; assert.ok(x1 > x0 && y1 > y0 && z1 > z0); const m = (w.from + w.to) / 2, c = w.ax === 'x' ? [m, w.at] : [w.at, m]; assert.ok(c[0] > x0 && c[0] < x1 && c[1] > z0 && c[1] < z1); }
});
test('nothing stands in the glass, and a thing that did would be found, from either side', () => {
  for (const w of PLAN.windows) for (const id of ['hall', w.room]) { const room = id === 'hall' ? H : roomOf(id), pieces = at(id); assert.ok(!crowded(room, pieces).some((s) => /in the window/.test(s))); const k = id === 'hall' ? -1 : 1, d = w.ax === 'x' ? k : -k, m = (w.from + w.to) / 2, c = w.ax === 'x' ? [m, w.at + d * 0.25] : [w.at + d * 0.25, m], turn = w.ax === 'x' ? (d > 0 ? 0 : 2) : d > 0 ? 1 : 3; assert.ok(crowded(room, [...pieces, { piece: 'cabinet', cell: c, turn, variant: 'double' }]).some((s) => /in the window/.test(s)), id + ' ' + w.room); }
});
test('every door off the hallway has its sign sticking out over it and its name on the wall beside it, with the arrow toward the door', () => {
  // (the lobby is not behind a door of the plan's but behind glass at the end of the hall: its name hangs over that, flat, tests/lobby.test.mjs)
  assert.deepEqual(Object.keys(ROOM_SIGNS).sort(), PLAN.rooms.map((r) => r.id).sort()); const ids = PLAN.rooms.map((r) => r.id).filter((id) => id !== 'lobby').sort(); assert.deepEqual(of('hallFlag').map((p) => p.variant).sort(), ids); assert.deepEqual(of('hallName').map((p) => p.variant.split(' ')[0]).sort(), ids);
  const doorOf = (id) => { const d = PLAN.doors.filter((q) => (q[3] === 'hall' ? q[4] : q[3]) === id && (q[3] === 'hall' || q[4] === 'hall')); assert.equal(d.length, 1, id); return d[0]; };
  for (const p of of('hallFlag')) { const [x, z] = doorOf(p.variant); assert.deepEqual(p.cell, [x, z], p.variant); }
  for (const p of of('hallName')) { const [id, way] = p.variant.split(' '), [x, z] = doorOf(id), right = [[1, 0], [0, -1], [-1, 0], [0, 1]][p.turn], s = (x - p.cell[0]) * right[0] + (z - p.cell[1]) * right[1]; assert.equal(s > 0 ? 'R' : 'L', way, id + ': the arrow points away from its door'); assert.ok(Math.abs(s) < 4, id); }
});
test('the lines on the floor lead from the conference room\'s door to every other but the lobby\'s glass ones, stay on the hallway\'s floor, and none crosses another', () => {
  assert.deepEqual(Object.keys(LINES).sort(), Object.keys(ROOM_SIGNS).filter((id) => id !== 'conf' && id !== 'lobby').sort());
  const { x: [X0, X1], z: [Z0, Z1] } = H.outer, { x: [x0, x1], z: [z0, z1] } = H.inner, seg = [];
  for (const [id, pts] of Object.entries(LINES)) {
    const [ax, az] = pts[0], [ex, ez] = pts.at(-1); assert.ok(Math.abs(ax) < 0.55 && az < -9.4, id); const d = PLAN.doors.find((q) => (q[3] === id || q[4] === id) && (q[3] === 'hall' || q[4] === 'hall')); assert.ok(Math.hypot(ex - d[0], ez - d[1]) < 0.6, id + ' ends ' + [ex, ez]);
    pts.slice(1).forEach((b, i) => { const a = pts[i]; assert.ok(Math.abs(a[0] - b[0]) < 1e-9 || Math.abs(a[1] - b[1]) < 1e-9, id + ': square to the walls'); seg.push([id, a, b]); for (let k = 0; k <= 20; k++) { const x = a[0] + (b[0] - a[0]) * k / 20, z = a[1] + (b[1] - a[1]) * k / 20; assert.ok(x > X0 && x < X1 && z > Z0 && z < Z1 && !(x > x0 - 0.4 && x < x1 + 0.4 && z > z0 - 0.4 && z < z1 + 0.4), `${id} at ${x}, ${z}`); } });
  }
  const box = ([, a, b]) => [Math.min(a[0], b[0]) - 0.036, Math.max(a[0], b[0]) + 0.036, Math.min(a[1], b[1]) - 0.036, Math.max(a[1], b[1]) + 0.036];
  for (const p of seg) for (const q of seg) if (p[0] < q[0]) { const a = box(p), b = box(q); assert.ok(a[0] >= b[1] || b[0] >= a[1] || a[2] >= b[3] || b[2] >= a[3], `${p[0]} runs into ${q[0]}`); }
});
test('the ladders go up to the hatches: each hatch of the huts is over the hallway, clear of the cable tray, with one ladder at it, and the ball leaves both', () => {
  const hat = of('hallHatch').map(spot); assert.equal(hat.length, 2); assert.equal(HATCHES.length, 2);
  for (const [x, z] of HATCHES) {
    assert.ok(hat.some(([a, b]) => Math.hypot(a - x, b - z) < 0.02), 'no hatch in the ceiling under the hut\'s at ' + [x, z] + ': ' + JSON.stringify(hat)); const { x: [x0, x1], z: [z0, z1] } = H.inner; assert.ok(z < z0 - 0.45 || z > z1 + 0.45 || x < x0 - 0.45 || x > x1 + 0.45);
    const mid = z < 0 ? -8 : 12; assert.ok(Math.abs(z - mid) > 0.45 + 0.22, 'the tray runs across it'); const l = LADDERS.find(([a]) => Math.abs(a - x) < 0.02); assert.ok(l && Math.abs(Math.abs(z - l[1]) - REACH) < 0.02); assert.ok(kept(S, x, WELL.y, z) && kept(S, x, 0, z));
  }
});
test('the two lockers the ball goes past are bolted to the wall and stand well in: the first whole, the other with two thirds of its foot', () => {
  const two = of('cabinet').filter((p) => p.cell[1] < -9).sort((a, b) => spot(a)[0] - spot(b)[0]); assert.equal(two.length, 2); const m = (spot(two[0])[0] + spot(two[1])[0]) / 2, b = of('hallBrace'); assert.equal(b.length, 1); assert.ok(Math.abs(spot(b[0])[0] - m) < 0.01 && spot(b[0])[1] === -10, 'the brackets are at the lockers');
  const share = (p) => { const [x0, x1, z0, z1] = boxOf(p); let n = 0; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) if (kept(S, x0 + (x1 - x0) * (i + 0.5) / 40, 0, z0 + (z1 - z0) * (j + 0.5) / 40)) n++; return n / 1600; };
  assert.equal(share(two[0]), 1); const s = share(two[1]); assert.ok(s > 0.64 && s < 1, 'its foot: ' + s);
});
test('the west hallway has things of its own: none of them stands anywhere else in the building, and none is on the painted lines', () => {
  const own = ['hallHose', 'hallRing', 'hallBay', 'hallWash', 'hallTests', 'hallBins', 'hallStretcher'], all = B.rooms.flatMap((r) => r.pieces), lines = Object.values(LINES).flat().map(([x]) => x).filter((x) => x < -14.4), edge = Math.min(...lines) - 0.036;
  for (const k of own) { const p = all.filter((q) => q.piece === k); assert.equal(p.length, 1, k); const [x, z] = spot(p[0]); assert.ok(x >= H.outer.x[0] && x <= H.inner.x[0] && z > H.outer.z[0] && z < H.outer.z[1], k); const b = boxOf(p[0]); if (b) assert.ok(b[1] < edge, k + ' stands on a line'); }
  // (forty tests done, today's is the forty-first)
  assert.match(TESTS, /^FORTY /); assert.equal(SCREENS.math.foot, 'TEST 41');
});
