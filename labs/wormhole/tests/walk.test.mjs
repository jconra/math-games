// The walk: one, from before the experiment to after it, seen from the control room's window (node --test
// labs/wormhole/tests/*.test.mjs; nothing here needs three.js or a screen)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { roomAt } from '../see.js';
import { PLAN, FLASH, TURN, flashAt, kept, walkAt, walkTimes } from '../plan.js';
const T = walkTimes(), F = 1 / 60, src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the walk tells it in order: conference room, hallway, control room, the window, the door, the open; no jumps; never through a wall', () => {
  let was = null, room = null; const said = [], H = PLAN.hall;
  for (let t = 0; t <= T.end; t += 0.05) {
    const p = walkAt(t), [x, , z] = p.pos; if (said.at(-1) !== p.stage) said.push(p.stage); assert.ok(p.pos.every(Number.isFinite) && Number.isFinite(p.yaw));
    if (was) assert.ok(Math.hypot(x - was[0], z - was[2]) < 0.16, 'a jump at ' + t); was = p.pos;
    // (from one room into the next only by a door, or, after it, out where the wall is gone)
    const id = roomAt(x, z)?.id ?? null; if (t > 0 && id !== room) assert.ok(PLAN.doors.some((d) => Math.hypot(d[0] - x, d[1] - z) < 0.6) || (p.after && id === null && !kept(PLAN.sphere, x, 1, z)), `through a wall from ${room} to ${id} at ${x.toFixed(1)},${z.toFixed(1)}`); room = id;
    const inHall = x > H.outer.x[0] && x < H.outer.x[1] && z > H.outer.z[0] && z < H.outer.z[1] && !(x > H.inner.x[0] && x < H.inner.x[1] && z > H.inner.z[0] && z < H.inner.z[1]);
    assert.ok(inHall || PLAN.rooms.some((r) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]) || PLAN.doors.some((d) => Math.hypot(d[0] - x, d[1] - z) < 0.6) || (p.after && z > 14), `${t.toFixed(1)} at ${x.toFixed(1)},${z.toFixed(1)}`);
  }
  assert.deepEqual(said, ['the conference room', 'the hallway', 'the control room', 'at the window', 'turning to the door', 'out of the door', 'in the open, looking back']);
});
test('the experiment happens once, while she stands at the window looking at the machine, and a few seconds follow in the dark', () => {
  let n = 0; for (let t = F; t <= T.end; t += F) if (walkAt(t).after !== walkAt(t - F).after) { n++; assert.ok(walkAt(t).after); }
  assert.equal(n, 1); assert.equal(walkAt(0).after, false); assert.equal(walkAt(T.end).after, true);
  for (const t of [T.swap - 1, T.swap - F, T.swap, T.turn - F]) { const p = walkAt(t); assert.equal(p.stage, 'at the window'); assert.ok(Math.abs(p.yaw) < 1e-9 && p.pos[2] > PLAN.window.z + 1 && p.pos[2] < PLAN.window.z + 2); }
  assert.ok(T.swap - T.window >= 3 && T.turn - T.swap >= 3 && T.turn - T.swap <= 8);
});
test('the flash is white at the very moment of the change, and well under a second long', () => {
  assert.equal(flashAt(T.swap), 1); assert.equal(flashAt(T.swap + FLASH.hold / 2), 1); let long = 0; for (let t = 0; t < T.end; t += F) { const v = flashAt(t); assert.ok(v >= 0 && v <= 1); if (v > 0) { long += F; assert.equal(walkAt(t).stage, 'at the window'); } }
  assert.ok(long > 0.3 && long < 0.7, long + ' s');
});
test('the walk is smooth: from one frame to the next the head never snaps round, up or down', () => {
  let a = walkAt(0); for (let t = F; t <= T.end; t += F) { const b = walkAt(t); let dy = Math.abs(b.yaw - a.yaw) % (2 * Math.PI); dy = Math.min(dy, 2 * Math.PI - dy);
    assert.ok(dy < 0.06, `yaw ${dy.toFixed(3)} at ${t.toFixed(2)}`); assert.ok(Math.abs(b.pitch - a.pitch) < 0.004, 'pitch at ' + t.toFixed(2)); assert.ok(Math.abs(b.pos[1] - a.pos[1]) < 0.004, 'height at ' + t.toFixed(2)); a = b; }
});
test('both half turns, from the window and out in the open, take nearly five seconds: never faster than 60 degrees a second, starting and ending gently', () => {
  for (const from of [T.turn, T.back]) { const speed = []; for (let t = 0; t < TURN - F / 2; t += F) speed.push(Math.abs(walkAt(from + t + F).yaw - walkAt(from + t).yaw) * 60 * 180 / Math.PI);
    assert.ok(Math.max(...speed) < 60, 'at most ' + Math.max(...speed)); assert.ok(speed[0] < 2 && speed.at(-1) < 2, [speed[0], speed.at(-1)].join()); assert.ok(Math.abs(speed.reduce((s, v) => s + v / 60, 0) - 180) < 0.5, 'half way round'); }
});
test('it ends in the open, off the lab\'s floor, looking back at what the ball kept', () => {
  const { pos: [x, , z], yaw } = walkAt(T.end), S = PLAN.sphere; assert.ok(!kept(S, x, 0, z)); const d = [-Math.sin(yaw), -Math.cos(yaw)], to = [S.x - x, S.z - z], l = Math.hypot(...to); assert.ok((d[0] * to[0] + d[1] * to[1]) / l > 0.999);
});
test('while the walk stands still a drag turns the head, and none of it reaches the orbit camera', () => {
  const s = src('main.js'); assert.match(s, /if \(!afoot\) return; e\.stopImmediatePropagation\(\)/); assert.ok(s.indexOf("on('pointerdown'") < s.indexOf('CAM = makeCamera('), 'the walk hears a drag first'); assert.match(s, /else if \(!afoot\) CAM\.update\(dt\)/);
});
