// YOUR OWN HANDS AND FOREARMS, seen through your own eyes while the axe is swung or a hand goes to the water. Looking through your own eyes your body is not drawn (light.js
// ghost: only its shadow is), as the eye would be inside it; this is a second drawing of the same person on the same bones, of the triangles from the elbows down only.
//   const A = makeArms(c)      c: a crew kit person       A.make() ahead of time       A.show(on) each frame
import * as THREE from 'three';
const BELOW = /^(LowerArm|Wrist|Hand|Index|Middle|Ring|Pinky|Thumb)/;
export function makeArms(c) {
  const list = []; let shown = false;
  function make() {
    const found = []; c.root.traverse((o) => { if (o.isSkinnedMesh) found.push(o); });
    for (const o of found) {
      const g = o.geometry, S = g.attributes.skinIndex, W = g.attributes.skinWeight, names = o.skeleton.bones.map((b) => BELOW.test(b.name)), I = g.index ? g.index.array : null; if (!S || !W || !I) continue;
      const own = new Uint8Array(S.count); for (let i = 0; i < S.count; i++) { let k = 0; for (let j = 0; j < 4; j++) if (names[S.getComponent(i, j)]) k += W.getComponent(i, j); own[i] = k > 0.6 ? 1 : 0; }
      const parts = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: I.length, materialIndex: 0 }];
      for (const p of parts) {
        const idx = []; for (let f = p.start; f < p.start + p.count; f += 3) if (own[I[f]] && own[I[f + 1]] && own[I[f + 2]]) idx.push(I[f], I[f + 1], I[f + 2]); if (idx.length < 30) continue;
        const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); for (const k in g.morphAttributes) h.morphAttributes[k] = g.morphAttributes[k]; h.setIndex(idx); const from = Array.isArray(o.material) ? o.material[p.materialIndex] : o.material, keep = from.userData; from.userData = {}; const m = from.clone(); from.userData = keep; m.onBeforeCompile = from.onBeforeCompile; m.customProgramCacheKey = from.customProgramCacheKey; 
        const q = new THREE.SkinnedMesh(h, m); q.name = 'own arms'; q.bind(o.skeleton, o.bindMatrix); q.bindMode = o.bindMode; q.frustumCulled = false; q.castShadow = false; q.receiveShadow = o.receiveShadow; if (o.morphTargetInfluences) { q.morphTargetInfluences = o.morphTargetInfluences; q.morphTargetDictionary = o.morphTargetDictionary; } q.visible = false; o.parent.add(q); q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); list.push({ q, from });
      }
    }
  }
  return {
    get shown() { return shown; }, list,
    // (made the first time, behind the loading notice; the light on them is what falls on the rest of you)
    make() { if (!list.length) make(); },
    show(on) { if (on && !list.length) make(); if (on) for (const { q, from } of list) { q.material.colorWrite = q.material.depthWrite = true; q.material.color?.copy(from.color); if ('envMapIntensity' in from) { q.material.envMapIntensity = from.envMapIntensity; q.material.envMap = from.envMap; } } if (on === shown) return; shown = on; for (const { q } of list) q.visible = on; },
  };
}
