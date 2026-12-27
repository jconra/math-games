// THE BERRY BUSHES' BERRIES (Mathozoic Island, slice 2), drawn while they grow back. Where the bushes stand: jungle.js BERRY; how long the berries
// take: gather.js. The bush with its berries and the very same bush without them are two kinds of the forest (kinds.js berry, berryBare), one of the
// two drawn on each spot, so a bush picked is bare in the very next frame, near and far, and nothing else of it changes. While new berries grow,
// they alone are drawn here on the bare bush: small and green where they hang, swelling, then turning (kinds.js uFellRipe); full grown, the bush
// goes over to the one with its berries, which looks just the same then.
// While somebody picks them they are drawn here too, and go a few at a time as the lights they turn into lift off, those nearest the hand first (the
// critic of slice 2, fault 4: they were all gone in one frame, half a second before the first light).
//   const B = makeBerries({ plants, store, G }); B.pick(n); B.update(camera, frustum)
//   B.hang(n, lights, hand)  just after pick: its berries hang on, to go as so many lights; hand: [x, y, z]. -> where each light is to lift from, [[x, y, z], ...], or null
//   B.leave(n, u)            so much of the lights has lifted off, 0 to 1 (1: every berry is gone)
import * as THREE from 'three';
import { ripeAt, bushId } from './gather.js?v=5';
import { Batch } from './felled.js?v=10';
const SHRINK = 0.8;          // (how long a berry takes to go, as a share of the time from one light to the next)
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
  // ---- one being picked ---- (a shape of its own: its berries' corners are moved as they go, each drawn in to its own middle)
  let hung = null; const none = () => { if (hung) { hung.batch.begin(); hung.batch.end(); hung.of = null; } };
  function hang(n, lights, hand) {
    const s = plants.bushSpot(n); if (!s || !(lights > 0)) return null; const f = plants.form('berry');
    if (!hung || hung.quality !== f.quality) { if (hung) hung.batch.free(); const g = flora.berriesOf(flora.geometry('berry', { quality: f.quality, seed: f.seed })), from = g.attributes.position.array; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(from), 3)); hung = { quality: f.quality, g, from, batch: new Batch(G, 'berry', g, { height: g.userData.plant.height }), all: berriesIn(g) }; hung.batch.ripe = true; }
    // (from the one nearest the hand on to the next nearest, and so along the bunches; as many together as it takes for each light to have its share)
    M.compose(P.set(s.x, s.y, s.z), Q.setFromAxisAngle(UP, s.turn), S.setScalar(s.size)); const at = hung.all.map((b) => S.set(...b.mid).applyMatrix4(M).toArray()), left = at.map((_, i) => i), row = []; let to = hand || [s.x, s.y + s.height, s.z];
    while (left.length) { let k = 0, least = Infinity; left.forEach((i, j) => { const d = Math.hypot(at[i][0] - to[0], at[i][1] - to[1], at[i][2] - to[2]); if (d < least) { least = d; k = j; } }); const i = left.splice(k, 1)[0]; row.push(i); to = at[i]; }
    hung.of = n; hung.row = row; hung.lights = lights; hung.u = 0; hung.g.attributes.position.array.set(hung.from); hung.g.attributes.position.needsUpdate = true; hung.batch.begin(); hung.batch.add(M.elements, { seat: s.seat, look: lookOf(s) }, 0, 1); hung.batch.end();
    return Array.from({ length: lights }, (_, k) => { const own = row.slice(Math.floor(k / lights * row.length), Math.max(Math.floor(k / lights * row.length) + 1, Math.floor((k + 1) / lights * row.length))), c = [0, 0, 0]; for (const i of own) for (let e = 0; e < 3; e++) c[e] += at[i][e] / own.length; return c; });
  }
  function leave(n, u) {
    if (!hung || hung.of !== n) return; if (u >= 1) { none(); return; } if (u <= hung.u) return; const A = hung.g.attributes.position, was = hung.u * hung.lights, now = u * hung.lights, size = (k, v) => { const q = Math.max(0, Math.min(1, (v - k) / SHRINK)); return 1 - q * q * (3 - 2 * q); }; hung.u = u;
    hung.row.forEach((i, j) => { const k = Math.floor(j / hung.row.length * hung.lights), z = size(k, now); if (z === size(k, was)) return; const b = hung.all[i]; for (let v = b.at; v < b.at + b.n; v++) for (let e = 0; e < 3; e++) A.array[v * 3 + e] = b.mid[e] + (hung.from[v * 3 + e] - b.mid[e]) * z; }); A.needsUpdate = true;
  }
  const lookOf = (s) => { const V = [0, 0, 0]; plants.kinds.get('berry').s.lookOf(V, 0, s.tint); return V; };
  // (made ahead, one copy of it for the first look to make its program ready, as felled.js ahead does)
  function* ahead() { const b = own(), O = new Float32Array(16); O[15] = 1; b.begin(); b.add(O, { seat: [0, 0, 0], look: [0, 0, 0] }); b.end(); b.mesh.visible = false; yield; }
  return { pick, hang, leave, update, ahead };
}
// each berry of a bush's: its corners (the first, how many: they lie one after another) and its middle
export function berriesIn(g) { const C = g.attributes.aCard.array, I = g.index.array, on = new Set(I), out = []; let b = null; for (const v of [...on].sort((p, q) => p - q)) { const m = [C[v * 3], C[v * 3 + 1], C[v * 3 + 2]]; if (b && v === b.at + b.n && m.every((x, e) => x === b.mid[e])) b.n++; else out.push(b = { at: v, n: 1, mid: m }); } return out; }
