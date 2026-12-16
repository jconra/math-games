// The labs' camera (orbit.js, copied unchanged into each lab): orbit by default, fly beside it.
//   nice -n 10 node --test labs/erosion/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCamera } from '../orbit.js';

class Canvas extends EventTarget {
  getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; }
  setPointerCapture() {}
}
const ev = (type, o) => Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, pointerType: 'mouse', button: 0, ...o });
function store() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; }
function rig(o = {}) {
  const canvas = new Canvas(), cam = { pos: [0, 100, 100], yaw: 0, pitch: -Math.PI / 4 };
  const win = { localStorage: o.ls || store() };
  const C = makeCamera({ canvas, cam, axes: 'gl', fov: Math.PI / 3, ground: o.ground || (() => 0), clear: 2, near: 5, far: 400, reach: 150, speed: 10, store: 't.camera', win, ...o.opts });
  const drag = (dx, dy, extra = {}) => {
    canvas.dispatchEvent(ev('pointerdown', { clientX: 400, clientY: 300, ...extra }));
    for (let k = 1; k <= 10; k++) canvas.dispatchEvent(ev('pointermove', { clientX: 400 + dx * k / 10, clientY: 300 + dy * k / 10, ...extra }));
    canvas.dispatchEvent(ev('pointerup', { clientX: 400 + dx, clientY: 300 + dy, ...extra }));
  };
  return { canvas, cam, C, win, drag };
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, a + ' is not ' + b);

test('orbit is the first mode, and the point is the ground under the middle of the view', () => {
  const { C } = rig();
  assert.equal(C.mode, 'orbit');
  const T = C.target; near(T[0], 0, 0.01); near(T[1], 0, 0.01); near(T[2], 0, 0.01); near(C.dist, Math.hypot(100, 100), 0.01);
});

test('a drag turns round the point at the same distance; the camera never goes under the ground', () => {
  const { cam, C, drag } = rig();
  drag(300, 0);
  near(dist(cam.pos, C.target), C.dist, 1e-6); assert.ok(cam.pos[0] !== 0, 'it went round');
  drag(0, -3000);   // (far down below the ground's level)
  assert.ok(cam.pos[1] >= 2 - 1e-6, 'above the ground: ' + cam.pos[1]);
  drag(0, 3000);    // (right over the top)
  assert.ok(cam.pitch >= -1.55 - 1e-9 && cam.pos[1] > 0);
});

test('the ground is kept under a hill as well as a flat', () => {
  const hill = (x, z) => 80 - 0.3 * Math.hypot(x, z - 60);
  const { cam, drag } = rig({ ground: hill });
  for (const [dx, dy] of [[200, -900], [-500, -900], [900, -400]]) { drag(dx, dy); assert.ok(cam.pos[1] >= hill(cam.pos[0], cam.pos[2]) + 2 - 1e-6); }
});

test('the wheel zooms toward the point within the near and far limits', () => {
  const { canvas, cam, C } = rig();
  const T = C.target;
  canvas.dispatchEvent(ev('wheel', { deltaY: -100, deltaMode: 0 }));
  assert.ok(C.dist < Math.hypot(100, 100)); near(dist(cam.pos, T), C.dist, 1e-6);
  for (let k = 0; k < 60; k++) canvas.dispatchEvent(ev('wheel', { deltaY: -300, deltaMode: 0 }));
  near(C.dist, 5, 1e-6);
  for (let k = 0; k < 60; k++) canvas.dispatchEvent(ev('wheel', { deltaY: 300, deltaMode: 0 }));
  near(C.dist, 400, 1e-6);
});

test('a right-drag slides the point; the camera turns not at all', () => {
  const { cam, C, drag } = rig();
  const yaw = cam.yaw, pitch = cam.pitch, T0 = C.target;
  drag(200, 0, { button: 2 });
  near(cam.yaw, yaw, 1e-12); near(cam.pitch, pitch, 1e-12); assert.ok(C.target[0] < T0[0] - 10, 'slid left as the land is dragged right');
});

test('a double-click makes the spot under it the point, the camera staying where it is', () => {
  const { canvas, cam, C } = rig();
  const P = cam.pos.slice(); const hit = C.pickAt(600, 450);
  assert.ok(hit && Math.abs(hit[1]) < 0.01);
  canvas.dispatchEvent(ev('dblclick', { clientX: 600, clientY: 450 }));
  for (let k = 0; k < 30; k++) C.update(1 / 60);
  near(dist(C.target, hit), 0, 1e-6); near(dist(cam.pos, P), 0, 1e-6); near(C.dist, dist(P, hit), 1e-6);
});

test('the lab moving the camera (a home view) is noticed: the point is found again, the camera not moved', () => {
  const { cam, C } = rig();
  cam.pos = [50, 30, 0]; cam.yaw = -Math.PI / 2; cam.pitch = -0.3;
  C.update(1 / 60);
  assert.deepEqual(cam.pos, [50, 30, 0]); near(C.target[1], 0, 0.01); near(C.target[0], 50 - 30 / Math.tan(0.3), 0.05);
});

test('WASD in orbit walks the point along the ground; in fly it moves the camera', () => {
  const r = rig(); const win = r.win;
  // (no window keys in Node: press them through the returned set)
  r.C.keys.add('KeyW'); const T0 = r.C.target; r.C.update(0.5); r.C.keys.clear();
  assert.ok(r.C.target[2] < T0[2] - 1, 'the point walked forward'); near(r.C.target[1], 0, 1e-6);
  r.C.setMode('fly'); assert.equal(win.localStorage.getItem('t.camera'), 'fly');
  const P = r.cam.pos.slice(); r.C.keys.add('KeyW'); r.C.update(0.5); r.C.keys.clear();
  near(r.cam.pos[2], P[2] - 5, 1e-6); near(r.cam.pos[1], P[1], 1e-9);
});

test('the choice is remembered for the lab', () => {
  const ls = store(); ls.setItem('t.camera', 'fly');
  assert.equal(rig({ ls }).C.mode, 'fly');
  assert.equal(rig().C.mode, 'orbit');
});

test('three.js axes: the point is in front as three.js draws it', () => {
  const canvas = new Canvas(), cam = { pos: { x: 100, y: 100, z: 0 }, yaw: Math.PI / 2, pitch: -Math.PI / 4 };   // (three: yaw +90 looks toward -x)
  const C = makeCamera({ canvas, cam, axes: 'three', fov: 1, ground: () => 0, near: 1, far: 500, win: { localStorage: store() } });
  near(C.target[0], 0, 0.01); near(C.target[2], 0, 0.01);
  C.lookFrom([10, 5, 10], [0, 1, 0]); near(Math.atan2(-(-10), -(-10)), cam.yaw, 1e-9); near(C.dist, Math.hypot(10, 4, 10), 1e-9);
});

test('the same camera file in every lab that has it', () => {
  const here = readFileSync(new URL('../orbit.js', import.meta.url), 'utf8');
  for (const lab of ['sky', 'waterwheel', 'flora', 'fire']) assert.equal(readFileSync(new URL('../../' + lab + '/orbit.js', import.meta.url), 'utf8'), here, lab);
});

test('looking low past the model to ground far off, the point is kept at the usual distance on the line of sight', () => {
  const { cam, C } = rig();
  cam.pos = [0, 10, 0]; cam.yaw = 0; cam.pitch = -0.02;   // (the ground under the middle is 500 m off)
  C.update(1 / 60);
  near(C.dist, 150, 1e-6); assert.deepEqual(cam.pos, [0, 10, 0]);
});

test('from under the ground (flown into it), orbit finds the ground where the line of sight comes back down into it', () => {
  const hill = (x, z) => (Math.abs(z + 40) < 20 ? 30 : 0);   // (a ridge 30 m high from z -60 to -20)
  const { cam, C } = rig({ ground: hill });
  C.setMode('fly'); cam.pos = [0, 20, -50]; cam.yaw = 0; cam.pitch = -0.1; C.update(1 / 60);   // (inside the ridge)
  C.setMode('orbit');
  assert.ok(C.dist > 1, 'not at the camera: ' + C.dist);
  assert.ok(C.target[2] < -60, 'past the ridge: ' + C.target);
});

test('follow false: zooming in and back out over bumpy land comes back to the same view (the Erosion Lab)', () => {
  // (the game's maker, 2026-12-12: "can you make it so that the camera doesn't try to follow the terrain? when I zoom in and
  // out it gets super bumpy". The old way kept every tilt the ground forced on it while zooming in, so zooming back out
  // left the view looking down a different way each time.)
  const bumps = (x, z) => 40 + 35 * Math.sin(x * 0.08) * Math.cos(z * 0.07);
  for (const follow of [true, false]) {
    const { canvas, cam, C } = rig({ ground: bumps, opts: { follow, far: 4000 } });
    C.lookFrom([0, 120, 1500], [0, 40, 0]); const tilt0 = cam.pitch, y0 = cam.pos[1];
    for (let i = 0; i < 60; i++) canvas.dispatchEvent(Object.assign(new Event('wheel', { cancelable: true }), { deltaY: i < 30 ? -120 : 120, clientX: 400, clientY: 300 }));
    if (!follow) { near(cam.pitch, tilt0, 1e-6); near(cam.pos[1], y0, 1e-3); }
    else assert.ok(Math.abs(cam.pitch - tilt0) > 0.1, 'the old way came back tilted: ' + cam.pitch + ' from ' + tilt0);
  }
});
