// THE BERRY BUSHES' BERRIES (Mathozoic Island, slice 2), drawn while they grow back. Where the bushes stand: jungle.js BERRY; how long the berries
// take: gather.js. The bush with its berries and the very same bush without them are two kinds of the forest (kinds.js berry, berryBare), one of the
// two drawn on each spot, so a bush picked is bare in the very next frame, near and far, and nothing else of it changes. While new berries grow,
// they alone are drawn here on the bare bush: small and green where they hang, swelling, then turning (kinds.js uFellRipe); full grown, the bush
// goes over to the one with its berries, which looks just the same then.
//   const B = makeBerries({ plants, store, G }); B.pick(n); B.update(camera, frustum)
import * as THREE from 'three';
import { ripeAt, bushId } from './gather.js?v=2';
import { Batch } from './felled.js?v=4';
const SMALL = 12;          // (pixels: a bush this small on the screen goes over in view, where a berry is a small part of a pixel)
export function makeBerries({ plants, store, G }) {
  const flora = plants.flora, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ball = new THREE.Sphere(); let batch = null, quality = null;
  function own() {
    const f = plants.form('berry'); if (batch && quality === f.quality) return batch; if (batch) batch.free(); quality = f.quality;
    const g = flora.geometry('berry', { quality, seed: f.seed }), height = g.userData.plant.height; batch = new Batch(G, 'berry', flora.berriesOf(g), { height }); batch.ripe = true; return batch;
  }
  for (const n of store.bushes.keys()) plants.setBare(n, true);
  let last = -1, at = [1e9, 0, 0], dirty = true;
  function pick(n) { const s = plants.bushSpot(n); if (!s || !store.laden(n)) return null; store.pick(n); plants.setBare(n, true); dirty = true; return { id: bushId(n), x: s.x, y: s.y, z: s.z, height: s.height }; }
  function update(camera, frustum) {
    const e = camera.position; if (!store.bushes.size && !dirty) return; if (!dirty && Math.abs(store.now - last) < 0.0002 && Math.hypot(e.x - at[0], e.y - at[1], e.z - at[2]) < 0.4) return; last = store.now; at = [e.x, e.y, e.z]; dirty = false;
    const done = [], b = own(); b.begin(); const fpx = plants.kinds.get('berry').s.fpx(camera);
    for (const n of [...store.bushes.keys()]) {
      const ripe = ripeAt(store.picked(n)); if (ripe <= 0) continue; const s = plants.bushSpot(n); if (!s) continue; const far = plants.asPicture(s, camera), d = Math.hypot(s.x - e.x, s.y - e.y, s.z - e.z);
      // (ripe: over to the bush with its berries, where nobody can see it done: close by the two look the same, and far off it waits to be tiny or out of view)
      if (ripe >= 1) { ball.center.set(s.x, s.y + s.height / 2, s.z); ball.radius = s.height; if (far === 0 || s.height * fpx / Math.max(1, d) < SMALL || !frustum.intersectsSphere(ball)) done.push(n); }
      if (far < 1) b.add(M.compose(P.set(s.x, s.y, s.z), Q.setFromAxisAngle(UP, s.turn), S.setScalar(s.size)).elements, { seat: s.seat, look: lookOf(s) }, far, ripe);
    }
    b.end(); for (const n of done) { store.ripe(n); plants.setBare(n, false); dirty = true; }          // (after its berries are drawn this once more: the forest shows its own from the next frame)
  }
  const lookOf = (s) => { const V = [0, 0, 0]; plants.kinds.get('berry').s.lookOf(V, 0, s.tint); return V; };
  // (made ahead, one copy of it for the first look to make its program ready, as felled.js ahead does)
  function* ahead() { const b = own(), O = new Float32Array(16); O[15] = 1; b.begin(); b.add(O, { seat: [0, 0, 0], look: [0, 0, 0] }); b.end(); b.mesh.visible = false; yield; }
  return { pick, update, ahead };
}
