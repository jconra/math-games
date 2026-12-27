// EYES THAT CATCH THE LIGHT, BY NIGHT: two small lights in the head of a hunter that has you or the lab in mind and looks your way (minding.js). The first that is seen of a pack, out in the trees. One draw call for all
// of them, most of them eight animals' (MOST); nothing is made before the first. They are where the eyes of the game maker's own models are painted, in the frame of the head bone, measured with
// rigs/night/danger/rig/eyes.mjs: [his left, his right]; along the bone's y the snout is.
// And THE MOON ON THEIR BACKS: a thin cold edge along the top of the same hunters' outline by night, so that a dark animal is seen against dark leaves at all (moonOn: once for each model, as it is loaded; nothing by day).
//   const E = makeEyes({ group });   E.begin(night 0..1, camera, high)   each frame;   E.put(body, model, id, up)  an animal's, after its pose is on (up: how much, 0 to 1);   E.done()
import * as THREE from 'three';
import { hash01 } from './driver.js?v=10';

export const EYES = {
  Deinonychus: [[0.0288, 0.1315, -0.0612], [-0.051, 0.1304, -0.0466]], Coelophysis: [[0.036, 0.1066, -0.0462], [-0.0002, 0.1055, -0.0576]], 'Tyrannosaurus-Smart': [[0.0284, 0.1456, -0.0702], [-0.0373, 0.1434, -0.0718]],
  Giganotosaurus: [[0.0348, 0.0981, -0.0268], [-0.019, 0.0978, -0.0405]], Allosaurus: [[-0.0599, 0.1716, -0.0378], [-0.0601, 0.1737, 0.0347]], Albertosaurus: [[-0.0618, 0.1585, 0.0036], [-0.0362, 0.1597, 0.0511]],
  Carnotaurus: [[0.0762, 0.1708, 0.0373], [0.0092, 0.1887, 0.0312]], Ceratosaurus: [[0.0342, 0.1484, -0.0568], [-0.0489, 0.1489, -0.0482]], Spinosaurus: [[0.0516, 0.0976, -0.005], [0.0095, 0.0978, -0.0533]],
};
const RIM = { value: new THREE.Vector3() }, MOON = [0.06, 0.078, 0.115];
export function moonOn(M) {
  if (!EYES[M.name]) return; const done = new Set(); M.scene.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (!m || done.has(m)) continue; done.add(m); const prev = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), key = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uMoonRim = RIM; const at = sh.fragmentShader.includes('#include <opaque_fragment>') ? '#include <opaque_fragment>' : '#include <output_fragment>'; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMoonRim;').replace(at, '{ float mr = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), mu = dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ); outgoingLight += uMoonRim * ( 0.3 + 1.4 * diffuseColor.rgb ) * ( mr * mr * mr * smoothstep( -0.1, 0.7, mu ) + 0.05 * smoothstep( 0.3, 1.0, mu ) ); }\n' + at); };
    m.customProgramCacheKey = () => 'moon|' + (own ? key.call(m) : String(prev)); m.needsUpdate = true; } });
}
const COLOUR = { Tyrannosaurus: [1, 0.62, 0.2], Giganotosaurus: [1, 0.5, 0.2], other: [0.86, 1, 0.42] }, MOST = 8;
// (how bright an eye is that looks along `way`, seen from there: not at all from the side of it or from behind, and shut for a moment now and then)
export const shine = (dot, far) => { const a = Math.max(0, Math.min(1, (dot - 0.12) / 0.6)), f = Math.max(0, Math.min(1, (far - 1.5) / 4)) * Math.max(0, Math.min(1, (95 - far) / 40)); return a * a * (3 - 2 * a) * f; };
export const shut = (id, t) => { const long = 3.2 + 4 * hash01(id, 1, 5), k = Math.floor(t / long); return t - k * long < 0.13 + 0.1 * hash01(id, k, 6); };

export function makeEyes({ group }) {
  let P = null, n = 0, night = 0, cam = null, high = 720, t = 0; const bones = new WeakMap(), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Vector3(), c = new THREE.Vector3(), pos = new Float32Array(MOST * 6), look = new Float32Array(MOST * 8);
  const make = () => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('look', new THREE.BufferAttribute(look, 4).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uHigh: { value: 720 } }, vertexShader: 'attribute vec4 look; uniform float uHigh; varying vec3 vC; void main() { vec4 p = viewMatrix * vec4( position, 1.0 ); p.xyz *= 1.0 - min( 0.4, 0.05 / max( 0.1, -p.z ) ); gl_Position = projectionMatrix * p; float s = projectionMatrix[1][1] * uHigh * 0.5 * look.w / max( 0.1, -p.z ); gl_PointSize = max( 3.2 * uHigh / 720.0, s ); vC = look.rgb; }', fragmentShader: 'varying vec3 vC; void main() { float d = length( gl_PointCoord * 2.0 - 1.0 ), a = exp( -d * d * 7.0 ) * 1.5 + exp( -d * d * 2.2 ) * 0.28 * step( d, 1.0 ); gl_FragColor = vec4( vC * a * ( 1.0 - smoothstep( 0.8, 1.0, d ) ) + vec3( 0.5 ) * exp( -d * d * 22.0 ) * vC.g, 1.0 ); }' });
    P = new THREE.Points(g, m); P.frustumCulled = false; P.renderOrder = 7; P.name = 'eyes in the dark'; group.add(P);
  };
  const boneOf = (B) => { let b = bones.get(B); if (b === undefined) { b = null; B.o.traverse((o) => { if (!b && o.isBone && o.name === 'head') b = o; }); bones.set(B, b); } return b; };
  return {
    begin(dark, camera, h, dt) { n = 0; RIM.value.set(...MOON).multiplyScalar(dark); night = dark; cam = camera; high = h; t += dt; },
    put(B, model, id, up = 1) {
      const E = EYES[model]; if (!E || n >= MOST || night < 0.05 || up < 0.05 || !cam) return; const b = boneOf(B); if (!b) return; if (shut(id, t)) return; b.updateWorldMatrix(true, false); const C = COLOUR[model.split('-')[0]] || COLOUR.other; cam.getWorldPosition(c);
      const m = b.matrixWorld, mx = (E[0][0] + E[1][0]) / 2, my = (E[0][1] + E[1][1]) / 2, mz = (E[0][2] + E[1][2]) / 2, s = B.s || 1; let any = false;
      for (let i = 0; i < 2; i++) { const e = E[i], wide = Math.hypot(e[0] - mx, e[1] - my, e[2] - mz) || 1; v.set(e[0], e[1], e[2]).applyMatrix4(m); w.set((e[0] - mx) / wide * 0.62, 0.78, (e[2] - mz) / wide * 0.62).transformDirection(m); q.copy(c).sub(v); const far = q.length(), k = night * up * shine(w.dot(q) / (far || 1), far), at = (n * 2 + i); pos[at * 3] = v.x; pos[at * 3 + 1] = v.y; pos[at * 3 + 2] = v.z; look[at * 4] = C[0] * k; look[at * 4 + 1] = C[1] * k; look[at * 4 + 2] = C[2] * k; look[at * 4 + 3] = wide * s * 0.9; if (k > 0.01) any = true; }
      if (any) n++;
    },
    done() { if (n && !P) make(); if (!P) return; P.visible = n > 0; if (!n) return; P.geometry.setDrawRange(0, n * 2); P.geometry.attributes.position.needsUpdate = P.geometry.attributes.look.needsUpdate = true; P.material.uniforms.uHigh.value = high; },
    get n() { return n; }, dispose() { if (P) { P.removeFromParent(); P.geometry.dispose(); P.material.dispose(); } },
  };
}
