// The Wormhole Lab's rules: the plan against the ball (what comes through whole, what is cut), the ball's own rule for a
// point and for a box, and the walk (node --test labs/wormhole/tests/*.test.mjs; nothing here needs three.js or a screen)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, FOOT, inFoot, kept, radiusAt, sideOf, floorShare, roomOf, whole, walkAt, walkTimes } from '../plan.js';
import { building, machineRoom, clashes } from '../building.js';
const S = PLAN.sphere;

test('the control room and the machine room are wholly inside the ball, with half a metre to spare', () => {
  assert.ok(whole(S, roomOf('control'), 0.5)); assert.ok(whole(S, roomOf('machine'), 0.5));
});
test('the rooms round them are cut: some of each floor comes through, never all of it', () => {
  for (const id of ['conf', 'fab', 'cap', 'pump', 'store']) { const f = floorShare(S, roomOf(id)); assert.ok(f > 0.1 && f < 0.95, id + ' ' + f); }
  assert.ok(floorShare(S, roomOf('conf')) < 0.3, 'only a sliver of the conference room');
});
test('out of the control room\'s door the hallway stops a couple of steps away and its far wall is gone', () => {
  const door = PLAN.doors.find((d) => d[3] === 'control'), edge = radiusAt(S, 0) + S.z, steps = edge - door[1];
  assert.ok(steps > 1 && steps < 3.5, 'floor outside the door: ' + steps);
  for (let y = 0; y <= 3; y += 0.25) for (let x = -3; x <= 3; x += 0.5) assert.ok(!kept(S, x, y, PLAN.hall.outer.z[1] - 0.25), 'the far wall at ' + x + ',' + y);
});
test('the conference table and its chairs were left behind', () => { assert.equal(sideOf(S, -3, 0, -17.4, 3, 0.8, -14.9), -1); });
test('a point is kept inside the ball, dropped outside it', () => {
  assert.ok(kept(S, S.x, S.y, S.z)); assert.ok(kept(S, S.r - 0.001, S.y, 0)); assert.ok(!kept(S, S.r + 0.001, S.y, 0)); assert.ok(!kept(S, 0, S.y + S.r + 0.001, 0));
  assert.ok(Math.abs(radiusAt(S, S.y) - S.r) < 1e-9); assert.equal(radiusAt(S, S.y + S.r + 1), 0);
});
test('a box is inside, outside or cut exactly when its points say so', () => {
  let seed = 7; const R = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }; const count = { 1: 0, '-1': 0, 0: 0 };
  for (let i = 0; i < 4000; i++) {
    const B = [R(-18, 18), R(-7, 8), R(-18, 18)], D = [R(0.05, 4), R(0.05, 4), R(0.05, 4)], s = sideOf(S, ...B, B[0] + D[0], B[1] + D[1], B[2] + D[2]); count[s]++;
    let yes = 0, no = 0; for (let k = 0; k < 125; k++) { const p = [k % 5, Math.floor(k / 5) % 5, Math.floor(k / 25)].map((q, j) => B[j] + D[j] * q / 4); if (kept(S, ...p)) yes++; else no++; }
    if (s === 1) assert.equal(no, 0); if (s === -1) assert.equal(yes, 0); if (yes && no) assert.equal(s, 0);
  }
  for (const k in count) assert.ok(count[k] > 100, 'some of each: ' + JSON.stringify(count));
});
test('every door stands in a wall its two rooms share, and the doors and the window do not overlap', () => {
  for (const [x, z, o, a, b] of PLAN.doors) {
    const r = roomOf(a) || roomOf(b); if (o === 'h') { assert.ok(r.z.includes(z), a); assert.ok(x - 0.7 > r.x[0] && x + 0.7 < r.x[1]); } else { assert.ok(r.x.includes(x), a); assert.ok(z - 0.7 > r.z[0] && z + 0.7 < r.z[1]); }
    assert.ok([a, b].includes('hall'));
  }
  assert.equal(PLAN.doors.filter((d) => d[3] === 'control' || d[4] === 'control').length, 1, 'the control room has the one door');
});
test('the rooms tile the block inside the hallway without overlapping, and all stand on the footprint', () => {
  const R = PLAN.rooms; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) assert.ok(R[i].x[1] <= R[j].x[0] || R[j].x[1] <= R[i].x[0] || R[i].z[1] <= R[j].z[0] || R[j].z[1] <= R[i].z[0], R[i].id + ' / ' + R[j].id);
  for (const r of R) for (const x of r.x) for (const z of r.z) assert.ok(inFoot(x, z), r.id); assert.equal(FOOT.length, 2);
});
test('every piece of the building is one of the lab\'s zones, placed on the half metre, turned a quarter at a time', () => {
  const B = building(), ids = B.rooms.map((r) => r.id); for (const id of ['machine', 'control', 'conf', 'fab', 'cap', 'pump', 'store', 'closet', 'hall', 'ceil', 'roof', 'skin', 'under']) assert.ok(ids.includes(id), id);
  for (const r of B.rooms) for (const p of r.pieces) { assert.ok(p.cell.every((v) => Number.isInteger(v * 2)), p.piece); assert.ok([0, 1, 2, 3].includes(p.turn), p.piece + ' ' + p.turn); }
  assert.equal(B.rooms.flatMap((r) => r.pieces).filter((p) => p.piece === 'wall' && p.variant === 'door').length, PLAN.doors.length);
  assert.deepEqual(['A', 'B', 'C'].map((k) => machineRoom(k).pieces[0].variant), ['A', 'B', 'C']);
});
test('the walk: conference room, hallway, control room window, out of the door; no jumps; never through a wall', () => {
  for (const after of [false, true]) {
    const T = walkTimes(after); let was = null; const seen = [];
    for (let t = 0; t <= T.end; t += 0.05) {
      const p = walkAt(t, after); if (seen.at(-1) !== p.stage) seen.push(p.stage);
      if (was) assert.ok(Math.hypot(p.pos[0] - was[0], p.pos[2] - was[2]) < 0.16, 'a jump at ' + t); was = p.pos; assert.ok(p.pos.every(Number.isFinite) && Number.isFinite(p.yaw));
      const [x, , z] = p.pos, H = PLAN.hall, inHall = x > H.outer.x[0] && x < H.outer.x[1] && z > H.outer.z[0] && z < H.outer.z[1] && !(x > H.inner.x[0] && x < H.inner.x[1] && z > H.inner.z[0] && z < H.inner.z[1]);
      assert.ok(inHall || PLAN.rooms.some((r) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]) || PLAN.doors.some((d) => Math.hypot(d[0] - x, d[1] - z) < 0.6) || (after && z > 14), `${after} ${t.toFixed(1)} at ${x.toFixed(1)},${z.toFixed(1)}`);
    }
    assert.deepEqual(seen.slice(0, 3), ['the conference room', 'the hallway', 'the control room']); assert.ok(seen.includes('at the window') && seen.includes('out of the door'));
  }
  const p = walkAt(walkTimes(true).window + 1, true); assert.ok(p.pos[2] > PLAN.window.z + 1 && p.pos[2] < PLAN.window.z + 2, 'standing at the window'); assert.ok(Math.abs(p.yaw) < 1e-6);
});
test('the walk is smooth: from one frame to the next the head never snaps round, up or down', () => {
  for (const after of [false, true]) {
    const T = walkTimes(after); let a = walkAt(0, after);
    for (let t = 1 / 60; t <= T.end; t += 1 / 60) { const b = walkAt(t, after); let dy = Math.abs(b.yaw - a.yaw) % (2 * Math.PI); dy = Math.min(dy, 2 * Math.PI - dy);
      assert.ok(dy < 0.06, `yaw ${dy.toFixed(3)} at ${t.toFixed(2)}`); assert.ok(Math.abs(b.pitch - a.pitch) < 0.004, 'pitch at ' + t.toFixed(2)); assert.ok(Math.abs(b.pos[1] - a.pos[1]) < 0.004, 'height at ' + t.toFixed(2)); a = b; }
  }
});
test('nothing hung on a wall stands in a post, a rib or a locker front', () => {
  for (const r of building().rooms) assert.deepEqual(clashes(r.pieces).map(([w, h]) => `${r.id}: ${h.piece} at ${h.cell} in a ${w.piece} ${w.variant}`), []);
  // (and the rule does see one when it is there)
  assert.equal(clashes([{ piece: 'wall', cell: [2, 9], turn: 3, variant: 'plain' }, { piece: 'screen', cell: [2, 9], turn: 3 }]).length, 1);
});
