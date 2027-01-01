// How you see (src/view.js): straight behind you but for taking aim; the wheel in past the nearest place is your own eyes, and out again comes back.
import { test as it } from 'node:test'; import assert from 'node:assert/strict'; import { there, ask, world } from './weaponsworld.mjs';
const test = (name, fn) => it(name, { skip: there ? false : 'three.js not found (set THREE_DIR): NOT checked' }, fn);
let THREE, makeView, CAM; if (there) { await world({ inv: [] }); THREE = await import('three'); ({ makeView } = await ask('mathozoic-island/src/view.js')); ({ CAM } = await ask('pi-nebula/src/chase.js')); }
const open = { reach: (a, b, l) => l, solidAt: () => false };
function run(ways = open) {
  const camera = new THREE.PerspectiveCamera(55, 1.8, 0.1, 100), V = makeView({ camera, ways }), feet = new THREE.Vector3(3, 0, 2), h = 0.7; V.snap(feet, h);
  const go = (secs, zoom = 0) => { for (let i = 0; i < secs * 60; i++) V.update(1 / 60, { feet, y: 0, heading: h, speed: 0, look: { dx: 0, dy: 0 }, zoom: i ? 0 : zoom }); return V; };
  const off = () => { camera.updateMatrixWorld(true); return feet.clone().setY(1.5).project(camera).x; }; return { V, go, off, camera };
}
test('you stand in the middle of the picture, near and far', () => { const R = run(); for (const z of [0, -3, -3, 12]) { R.go(2, z); assert.ok(Math.abs(R.off()) < 0.01, `${z}: ${R.off()}`); } });
test('taking aim the view goes past your shoulder, and back to the middle after', () => { const R = run(); R.go(1); R.V.aside = 1; R.go(1.5); assert.ok(R.off() < -0.1, `${R.off()}`); R.V.aside = 0; R.go(1.5); assert.ok(Math.abs(R.off()) < 0.02, `${R.off()}`); });
test('the wheel on in past the nearest place is your own eyes, and out again comes back to the nearest place', () => {
  const R = run(), { V, go } = R; let n = 0; while (!V.own && n < 30) { go(0.1, -1); n++; } assert.ok(n > 5 && n < 12, `${n} steps`); go(1); assert.equal(V.k, 1); assert.equal(V.body, 0);
  go(0.5, -2); assert.ok(V.own); go(1, 1); assert.ok(!V.own); assert.equal(V.k, 0); assert.ok(Math.abs(V.chase.zoom - CAM.zoomMin) < 1e-9); go(1, 2); assert.ok(V.chase.zoom > CAM.zoomMin); });
test('a page up before your eyes keeps them: the wheel does nothing', () => { const { V, go } = run(); V.turnTo(true); V.fixed = true; go(0.5, 3); assert.ok(V.own); V.fixed = false; go(0.5, 1); assert.ok(!V.own); });
test('from behind you the look goes on up into the sky once the view is at its lowest, and comes back down the same way first', async () => {
  const { skyward, VIEW } = await ask('mathozoic-island/src/view.js'); assert.deepEqual(skyward(0, -50, false), [0, -50]); const [up, left] = skyward(0, -50, true); assert.ok(up > 0.1 && left === 0); assert.equal(skyward(0.8, -500, true)[0], VIEW.sky); const [to, rest] = skyward(0.1, 100, true); assert.equal(to, 0); assert.ok(rest > 70 && rest < 80); assert.deepEqual(skyward(0, 40, true), [0, 40]);
});
