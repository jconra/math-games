// YOUR OWN HANDS AND ARMS, seen through your own eyes while the axe is swung or a hand goes to the water. Looking through your own eyes your body is not drawn (light.js
// ghost: only its shadow is), as the eye would be inside it; this is a second drawing of the same person on the same bones, of the arms' triangles only (up to the shoulders, or a
// raised arm would show its open end).
//   const A = makeArms(c)      c: a crew kit person       A.make() ahead of time       A.show(on) each frame
import * as THREE from 'three';
const BELOW = /^(UpperArm|LowerArm|Wrist|Hand|Index|Middle|Ring|Pinky|Thumb)/;
// WHERE THE ARMS ARE CUT FROM THE COAT: the open ends closed with the same cloth, or looking down you see into two empty sleeves. all, own: triangles (indices) of the whole
// mesh and of the arms; key(i): one name for all the corners at the same place (a seam has two). -> the triangles that close them
export function capsOf(all, own, key) {
  const edges = (I) => { const n = new Map(); for (let f = 0; f < I.length; f += 3) for (let j = 0; j < 3; j++) { const a = key(I[f + j]), b = key(I[f + (j + 1) % 3]); if (a === b) continue; const k = a < b ? a + '|' + b : b + '|' + a; n.set(k, (n.get(k) || 0) + 1); } return n; };
  const whole = edges(all), arm = edges(own), next = new Map(), at = new Map(); for (let f = 0; f < own.length; f += 3) for (let j = 0; j < 3; j++) { const i = own[f + j], q = own[f + (j + 1) % 3], a = key(i), b = key(q), k = a < b ? a + '|' + b : b + '|' + a; if (a !== b && arm.get(k) === 1 && whole.get(k) > 1) { next.set(b, a); at.set(a, i); at.set(b, q); } }
  const out = []; while (next.size) { const first = next.keys().next().value, loop = [first]; let v = next.get(first); next.delete(first); while (v != null && v !== first && loop.length < 4000) { loop.push(v); const n = next.get(v); next.delete(v); v = n; } if (loop.length < 6) continue; for (let i = 1; i + 1 < loop.length; i++) out.push(at.get(loop[0]), at.get(loop[i]), at.get(loop[i + 1])); }
  return out;
}
// (their own corners, a plain bit of cloth each: the picture of the cloth's one spot at the loop's first corner, or it would be smeared across the hole)
const GET = ['getX', 'getY', 'getZ', 'getW'];
function closing(g, caps) {
  const G = new THREE.BufferGeometry(), pick = (A, of) => { const n = A.itemSize, out = new THREE.BufferAttribute(new Float32Array(caps.length * n), n); for (let i = 0; i < caps.length; i++) for (let j = 0; j < n; j++) out.array[i * n + j] = A[GET[j]](of(i)); return out; };
  for (const k in g.attributes) { const one = /^(uv|color)/.test(k), A = pick(g.attributes[k], (i) => caps[one ? i - i % 3 : i]); G.setAttribute(k, k === 'skinIndex' ? new THREE.BufferAttribute(Uint16Array.from(A.array), 4) : A); } for (const k in g.morphAttributes) G.morphAttributes[k] = g.morphAttributes[k].map((A) => pick(A, (i) => caps[i])); G.morphTargetsRelative = g.morphTargetsRelative; return G;
}
export function makeArms(c) {
  const list = []; let shown = false;
  function make() {
    worn(); const found = []; c.root.traverse((o) => { if (o.isSkinnedMesh) found.push(o); });
    for (const o of found) {
      const g = o.geometry, S = g.attributes.skinIndex, W = g.attributes.skinWeight, names = o.skeleton.bones.map((b) => BELOW.test(b.name)), I = g.index ? g.index.array : null; if (!S || !W || !I) continue;
      const own = new Uint8Array(S.count); for (let i = 0; i < S.count; i++) { let k = 0; for (let j = 0; j < 4; j++) if (names[S.getComponent(i, j)]) k += W.getComponent(i, j); own[i] = k > 0.6 ? 1 : 0; }
      const parts = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: I.length, materialIndex: 0 }];
      for (const p of parts) {
        const idx = []; for (let f = p.start; f < p.start + p.count; f += 3) if (own[I[f]] && own[I[f + 1]] && own[I[f + 2]]) idx.push(I[f], I[f + 1], I[f + 2]); if (idx.length < 30) continue;
        const P = g.attributes.position, key = (i) => Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4), caps = capsOf(I, idx, key);
        const from = Array.isArray(o.material) ? o.material[p.materialIndex] : o.material, keep = from.userData; from.userData = {}; const m = from.clone(); from.userData = keep; m.side = THREE.DoubleSide; m.onBeforeCompile = (sh, r) => { from.onBeforeCompile.call(m, sh, r); if (sh.uniforms.uLabGone) sh.uniforms.uLabGone = { value: 0 }; };      // (you are dissolved, light.js ghost; your arms are not)
        m.customProgramCacheKey = from.customProgramCacheKey;
        const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); for (const k in g.morphAttributes) h.morphAttributes[k] = g.morphAttributes[k]; h.setIndex(idx);
        for (const G of caps.length ? [h, closing(g, caps)] : [h]) {
          const q = new THREE.SkinnedMesh(G, m); q.name = 'own arms'; q.bind(o.skeleton, o.bindMatrix); q.bindMode = o.bindMode; q.frustumCulled = false; q.castShadow = false; q.receiveShadow = o.receiveShadow; if (o.morphTargetInfluences) { q.morphTargetInfluences = o.morphTargetInfluences; q.morphTargetDictionary = o.morphTargetDictionary; } q.visible = false; o.parent.add(q); q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); list.push({ q, from, of: G === h ? o : null });
        }
      }
    }
  }
  // (armour.js: a stiff thing worn on the arm goes with it, `ownArm`. again(): one went on or came off. The arms stay cut as they were, which takes a tenth of a second to do; only the sleeve's points are the clothes' new ones)
  const worn = () => { const found = []; c.root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.userData.ownArm) found.push(o); }); for (const o of found) { const from = o.material, m = from.clone(); m.onBeforeCompile = (sh, r) => { from.onBeforeCompile.call(m, sh, r); if (sh.uniforms.uLabGone) sh.uniforms.uLabGone = { value: 0 }; }; m.customProgramCacheKey = from.customProgramCacheKey; const q = new THREE.Mesh(o.geometry, m); q.name = 'own arms'; q.frustumCulled = false; q.castShadow = false; q.visible = false; o.parent.add(q); q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); list.push({ q, from, stiff: true }); } };
  function again() {
    if (!list.length) return; for (let i = list.length - 1; i >= 0; i--) { const { q, of, stiff } = list[i]; if (stiff) { q.removeFromParent(); q.material.dispose(); list.splice(i, 1); } else if (of) for (const k of ['position', 'skinIndex', 'skinWeight']) if (q.geometry.attributes[k] !== of.geometry.attributes[k]) q.geometry.setAttribute(k, of.geometry.attributes[k]); }
    worn(); if (shown) { shown = false; this.show(true); }
  }
  return {
    again,
    get shown() { return shown; }, list,
    // (made the first time, behind the loading notice; the light on them is what falls on the rest of you)
    make() { if (!list.length) make(); },
    show(on) { if (on && !list.length) make(); if (on) for (const { q, from } of list) { q.material.colorWrite = q.material.depthWrite = true; q.material.color?.copy(from.color); if ('envMapIntensity' in from) { q.material.envMapIntensity = from.envMapIntensity; q.material.envMap = from.envMap; } } if (on === shown) return; shown = on; for (const { q } of list) q.visible = on; },
  };
}
