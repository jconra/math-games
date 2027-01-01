// The follow camera goes on into the player's own eyes when zoomed in all the way, and a notch out is behind them again (src/chase.js). It needs three.js, asked for by the other games' way of it
import test from 'node:test'; import assert from 'node:assert/strict';
import { world, ask } from '../../mathozoic-island/tests/weaponsworld.mjs';
let THREE, makeChase, CAM; try { await world({ inv: [] }); THREE = await import('three'); ({ makeChase, CAM } = await ask('pi-nebula/src/chase.js')); } catch { THREE = null; }
const open = { reach: (a, b, l) => l, solidAt: () => false }, skip = THREE ? false : 'no three.js here';
const make = (opts) => { const cam = new THREE.PerspectiveCamera(), C = makeChase(cam, open, opts), feet = new THREE.Vector3(3, 0, 4); C.snap(feet, 0.7); const go = (o = {}, n = 60) => { for (let i = 0; i < n; i++) C.update(1 / 60, { feet, heading: 0.7, speed: 0, ...o, zoom: i ? 0 : o.zoom || 0 }); }; return { cam, C, feet, go, ahead: () => cam.getWorldDirection(new THREE.Vector3()) }; };
test('in all the way is their own eyes, looking the way the view looked; a notch out is close behind', { skip }, () => {
  const { cam, C, feet, go, ahead } = make({ eyes: true }); go({ zoom: -20 }); assert.equal(C.own, false); assert.equal(C.zoom, CAM.zoomMin); go({ zoom: -1 }); assert.equal(C.own, true);
  assert.ok(Math.hypot(cam.position.x - feet.x, cam.position.z - feet.z) < 1e-6); assert.ok(cam.position.y > 1.5 && cam.position.y < 1.75); const a = ahead(); assert.ok(Math.abs(a.x - Math.sin(0.7)) < 1e-6 && Math.abs(a.y) < 1e-6); assert.ok(C.near < 0.01);
  go({ zoom: 1 }); assert.equal(C.own, false); assert.ok(C.near > 1, String(C.near));
});
test('through their eyes one can look down at what is close, the view never swings by itself, and no roll comes in', { skip }, () => {
  const { cam, C, go, ahead } = make({ eyes: true }); go({ zoom: -20 }); go({ zoom: -1 }); go({ look: { dx: 0, dy: 400 } }, 1); go(); assert.ok(ahead().y < -0.9); const yaw = C.yaw; go({ heading: 2.5, speed: 3 }, 300); assert.equal(C.yaw, yaw); assert.ok(Math.abs(new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).y) < 1e-6);
});
test('held at a job it does not change over, and whoever does not ask for it has the camera as it was', { skip }, () => {
  const A = make({ eyes: true }); A.go({ zoom: -20, hold: true }); A.go({ zoom: -1, hold: true }); assert.equal(A.C.own, false); const B = make(); B.go({ zoom: -20 }); B.go({ zoom: -1 }); assert.equal(B.C.own, false); assert.ok(B.C.near > 1);
});
