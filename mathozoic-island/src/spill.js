// THE LAB'S LIGHT ON THE GROUND ROUND IT, at night, once its lamps are on: what falls out of the rooms the experiment cut open, strongest at the edge and gone some metres out. One draw, laid on the real
// ground, that adds a little warm light to it; nothing by day. It comes on with each room's own lamps (labs/wormhole/lab.js awake), flicker and all.
//   const L = makeSpill({ lab, isle, at: { x, z, r }, building })      L.step(dt)
import * as THREE from 'three';
export const SPILL = { from: 0.15, reach: 9, k: 0.3, colour: [1.0, 0.86, 0.62] };          // (metres out from the edge where it starts and ends; how strong at the edge)
// how dark it is, 0 day to 1 night, by the island's hour
export const dark = (h) => { const s = Math.sin((h - 6) / 12 * Math.PI); return Math.max(0, Math.min(1, 0.55 - s * 2.4)); };
export function makeSpill({ scene, isle, at, building }) {
  const N = 72, M = 7, P = new Float32Array((N + 1) * (M + 1) * 3), K = new Float32Array((N + 1) * (M + 1)), I = [], fall = Array.from({ length: M + 1 }, (_, j) => (1 - j / M) ** 1.8 * (j ? 1 : 0.85)); let lit = -1, t = 0; const V = new THREE.Vector3(), own = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const a = i / N * Math.PI * 2, r = at.r + SPILL.from + SPILL.reach * (j / M) ** 1.25, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r, v = i * (M + 1) + j; P[v * 3] = x; P[v * 3 + 1] = isle.heightAt(x, z) + 0.05; P[v * 3 + 2] = z; if (i < N && j < M) I.push(v, v + 1, v + M + 1, v + M + 1, v + 1, v + M + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); g.setIndex(I); g.computeBoundingSphere();
  const u = { uK: { value: 0 }, uC: { value: new THREE.Vector3(...SPILL.colour) } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: 'attribute float aK; varying float vK; void main() { vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uK; uniform vec3 uC; varying float vK; void main() { gl_FragColor = vec4( uC * vK * uK * 7.0, 1.0 ); }' });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; mesh.visible = false; scene.add(mesh);
  // (what each stretch of the edge gives: the room just inside it)
  function read() { let s = 0; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; own[i] = Math.max(...[1.2, 3].map((d) => building.awake(V.set(at.x + Math.sin(a) * (at.r - d), at.y + 1, at.z + Math.cos(a) * (at.r - d))) || 0)); s += own[i]; } if (Math.abs(s - lit) < 1e-3) return; lit = s; for (let i = 0; i <= N; i++) { const w = (own[i] * 2 + own[(i + 1) % N] + own[(i + N - 1) % N] + own[(i + 2) % N] + own[(i + N - 2) % N]) / 6; for (let j = 0; j <= M; j++) K[i * (M + 1) + j] = w * fall[j]; } g.attributes.aK.needsUpdate = true; }
  return { mesh, step(dt) { const k = Math.max(dark(isle.hour ?? 12), 0.8 * (1 - (isle.weather?.open ?? 1))); mesh.visible = k > 0.01 && lit !== 0; u.uK.value = k * SPILL.k; if ((t -= dt) <= 0 || building.waking?.busy) { t = 0.5; read(); mesh.visible = k > 0.01 && lit > 0; } } };
}
