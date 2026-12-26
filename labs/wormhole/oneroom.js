// ONE ROOM FIRST: the conference room as it is seen from one seat, on the screen long before the rest of the lab is even asked for. It is no second
// room: tools/remake.mjs saves what the lab's own page has built and lit (light/conf.room: packroom.js says what is kept), and it is drawn here
// in the lab's own materials (calm.js), so it looks as the lab will and needs none of the code that builds a room. When the whole lab stands, a page
// draws that instead, from the same place (README.md, "One room first").
//   const room = await openRoom()                     the saved room (roomfile.js), plain numbers
//   const R = makeOneRoom({ saved: room, exposure })  -> R.group: hang it where you like (it stands in the plan's own metres)
//   R.within(renderer, draw)   draw() a picture of it: everything the lab's materials share is set for this room, and put back as it was
//   R.whole(await openRoom(WHOLE))   the whole of it in place of what that seat sees, before the view leaves the seat: the same room, nothing on the screen changes
//   R.lamps(k)   how bright the room's own lamps are, 1 to LOW (dimmed for a presentation: never lower: calm.js OUT would take the power for gone)
import * as THREE from 'three';
import { makeMaterials, U as KU } from '../../pi-nebula/kit/materials.js';
import { calm, YARD } from './calm.js?v=1';
import { STAND, EXPOSURE, standAt, held } from './stand.js?v=1';
import { DAY } from './daylight.js?v=2';
import { LIT } from './charge.js?v=3';
import { openRoom, SEAT, WHOLE } from './roomfile.js?v=1';

export { openRoom, SEAT, WHOLE };

// the lamps turned down for the slides: how much of the light they throw is left, and how bright their glass still is
export const LOW = 0.56, GLASS = 0.3;
function mirror({ w, h, rgbe }) {
  const a = new Uint16Array(w * h * 4), H = THREE.DataUtils.toHalfFloat, one = H(1); for (let i = 0; i < w * h; i++) { const e = rgbe[i * 4 + 3], k = e ? 2 ** (e - 128) / 255 : 0; for (let c = 0; c < 3; c++) a[i * 4 + c] = H(rgbe[i * 4 + c] * k); a[i * 4 + 3] = one; }
  const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.HalfFloatType, THREE.CubeUVReflectionMapping, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter); t.needsUpdate = true; return t;
}
// (the same dressing as lab.js gives a room before the experiment: its lit materials calm, its glowing ones held)
export function makeOneRoom({ saved, exposure = EXPOSURE }) {
  const group = new THREE.Group(), set = makeMaterials(), env = saved.env && mirror(saved.env), own = []; group.name = 'one room'; for (const n of ['solid', 'floor', 'decal']) { const m = calm(set[n], true); m.envMap = env; m.envMapIntensity = m.userData.gain = 1.25; } for (const n of ['glow', 'screen', 'glass']) held(set[n]);
  const shapes = {}, shape = (M) => { const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(M.index, 1)); for (const [name, A] of Object.entries(M.at)) g.setAttribute(name, new THREE.BufferAttribute(A.array, A.s, A.norm)); own.push(g); return g; };
  const lay = (meshes) => { for (const [k, M] of Object.entries(meshes)) { const g = shape(M); if (shapes[k]) { const old = shapes[k].geometry; shapes[k].geometry = g; own.splice(own.indexOf(old), 1); old.dispose(); continue; } const m = shapes[k] = new THREE.Mesh(g, set[k]); m.name = k; m.frustumCulled = false; group.add(m); } }; lay(saved.meshes);
  let lamps = 1; const sky = new THREE.Color(), low = new THREE.Color(), toPlan = new THREE.Matrix4(), toWorld = new THREE.Matrix4();
  const R = {
    group, set, env, whole(room) { lay(room.meshes); },
    lamps(k = 1) { lamps = k; const F = YARD.fill; KU.bakeGain.value = k; STAND.uFillSky.value.setHex(F.sky).multiplyScalar(F.on * k); STAND.uFillLow.value.setHex(F.low).multiplyScalar(F.on * k); for (const n of ['solid', 'floor', 'decal']) set[n].envMapIntensity = set[n].userData.gain * k; set.glow.color.setScalar(glassAt(k)); },
    // (the page's other pictures use the very same numbers, the kit's and stand.js's: this room's are put in for its own picture, and theirs put back)
    within(renderer, fn) {
      const sh = renderer.shadowMap, was = [KU.bakeGain.value, KU.aoDirect.value, STAND.uGain.value, STAND.uPage.value, STAND.uSunIn.value, DAY.on.value, LIT.value.x, sh.autoUpdate, sh.needsUpdate, renderer.toneMappingExposure];
      sky.copy(STAND.uFillSky.value); low.copy(STAND.uFillLow.value); toPlan.copy(STAND.uToPlan.value); toWorld.copy(STAND.uToWorld.value); standAt(group.matrixWorld);
      KU.aoDirect.value = 0.6; STAND.uGain.value = EXPOSURE / exposure; STAND.uPage.value = exposure / EXPOSURE; STAND.uSunIn.value = DAY.on.value = LIT.value.x = 0; sh.autoUpdate = sh.needsUpdate = false; renderer.toneMappingExposure = exposure; R.lamps(lamps); renderer.setRenderTarget(null); fn();
      [KU.bakeGain.value, KU.aoDirect.value, STAND.uGain.value, STAND.uPage.value, STAND.uSunIn.value, DAY.on.value, LIT.value.x, sh.autoUpdate, sh.needsUpdate, renderer.toneMappingExposure] = was; STAND.uFillSky.value.copy(sky); STAND.uFillLow.value.copy(low); STAND.uToPlan.value.copy(toPlan); STAND.uToWorld.value.copy(toWorld);
    },
    // (only what is its own: a page may have hung things of its own on the group)
    dispose() { group.removeFromParent(); for (const g of own) g.dispose(); env?.dispose(); },
  };
  return R;
}
// how bright the lamps' own glass is when the light they throw is at k
export const glassAt = (k) => GLASS + (1 - GLASS) * Math.max(0, Math.min(1, (k - LOW) / (1 - LOW)));
