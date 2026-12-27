// WHAT IS SEEN OF THE CANOE (canoe.js): the game's maker's own (assets/built/canoe.glb: every triangle as he made it), its two paddles, made here of wood, the lid that keeps the lake out of it, and what it leaves on the water.
//   hull() -> his canoe at its size, its keel's middle at 0 0 0, its bow toward +z       paddle(seed) -> a Mesh, 0 0 0 its grip, its shaft down along -y, its blade's flat toward z
//   lid() -> a Mesh nobody sees: it stands in the water's way (the sheets of water are drawn after it and not where it is), a hand under the rim       makeWake(scene, dial) -> { step(dt, at, ...), ring(x, y, z, r), dispose() }
import * as THREE from 'three';
import { Maker, CELL as C } from '../../labs/holo-ui/items.js?v=5';
import { file, real } from './kinds.js?v=3';
import { CANOE as R } from './rules_canoe.js?v=1';
import { PADDLE, rimAt } from './canoesum.js?v=1';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2; let his = null;
export const load = () => file('canoe').then((F) => { his = F; });
export function hull() { const m = new THREE.Mesh(his.geo, his.mat); m.scale.setScalar(R.long); m.castShadow = m.receiveShadow = true; m.name = 'canoe'; return m; }
export function paddle(seed = 1) {
  const m = new Maker(), n = 8, end = PADDLE.blade + PADDLE.tip[0], ring = (y, a, b) => Array.from({ length: n }, (_, i) => { const t = -i / n * TAU; return V(Math.cos(t) * a, -y, Math.sin(t) * b); }), wob = (y) => 1 + 0.06 * Math.sin(y * 9 + seed * 2);
  // (split and shaved: a knob for the upper hand, a round shaft, the blade thin at its edges and thicker down its middle)
  const G = [[0, 0.012, 0.012], [0.006, 0.026, 0.021], [0.03, 0.031, 0.023], [0.06, 0.022, 0.019], [0.1, 0.0165, 0.0165]], S = [0.3, 0.6, 0.9, 1.02].map((y) => [y, PADDLE.r * wob(y), PADDLE.r * wob(y + 1)]), B = [[1.1, 0.027, 0.0155], [1.16, 0.056, 0.013], [1.24, 0.079, 0.0105], [1.36, 0.086, 0.0085], [1.45, 0.08, 0.007], [1.495, 0.058, 0.006], [end, 0.026, 0.004]].map(([y, a, b]) => [y, a * wob(y * 0.5), b]);
  m.skin([...G, ...S, ...B].map((q) => ring(...q)), C.handle, { loop: true, u: 1.2, v: 3, eu: 2, ev: 2 }); m.disc(ring(end, 0.026, 0.004), V(0, -1, 0), C.handle); const o = real(m); o.name = 'paddle'; return o;
}
let sheet = null; export function lid() {
  if (!sheet) { const P = [], I = [], n = 24; for (let i = 0; i <= n; i++) { const z = (i / n - 0.5) * 0.93 * R.long, [x, y] = rimAt(z); P.push(x * 0.97, y - 0.045, z, -x * 0.97, y - 0.045, z); if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k, k - 1, k + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.userData.kept = true; sheet = [g, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, transparent: true, fog: false })]; }
  const m = new THREE.Mesh(...sheet); m.renderOrder = -5; m.name = 'lid'; m.userData.noLight = true; m.castShadow = m.receiveShadow = false; return m;
}

// THE WATER BEHIND IT: two lines of broken water that part from its bow's way and die out, and a ring where a paddle goes in. One strip of triangles and one of rings; dial(): 0 rings only, 1 all of it
const VERT = 'attribute float a; varying float vA; varying vec2 vP;\n#include <common>\n#include <fog_pars_vertex>\nvoid main() { vA = a; vP = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}';
const FRAG = 'uniform vec3 c; uniform float k; varying float vA; varying vec2 vP;\n#include <common>\n#include <fog_pars_fragment>\nfloat h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }\nvoid main() { float b = 0.45 + 0.75 * n(vP * 5.0) * n(vP * 13.0 + 4.0) * 2.0; gl_FragColor = vec4(c, clamp(vA * k * b, 0.0, 0.8));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}';
export function makeWake(scene, dial = () => 1) {
  const MOST = 44, RINGS = 10, SEG = 22, mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { c: { value: new THREE.Color(0.86, 0.93, 0.95) }, k: { value: 0.5 } }]), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide });
  const strip = (verts, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(verts), 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; m.name = 'wake'; scene.add(m); return m; };
  const wi = []; for (let s = 0; s < 2; s++) for (let i = 0; i < MOST - 1; i++) { const o = s * MOST * 3 + i * 3; for (const q of [0, 1]) wi.push(o + q, o + q + 1, o + q + 3, o + q + 3, o + q + 1, o + q + 4); } const W = strip(MOST * 6, wi), ri = []; for (let r = 0; r < RINGS; r++) for (let i = 0; i < SEG; i++) { const o = r * SEG * 3 + i * 3, p = r * SEG * 3 + ((i + 1) % SEG) * 3; for (const q of [0, 1]) ri.push(o + q, o + q + 1, p + q, p + q, o + q + 1, p + q + 1); } const O = strip(RINGS * SEG * 3, ri);
  const trail = [], rings = []; let since = 0;
  return {
    ring(x, y, z, r = 0.5, k = 1) { if (rings.length >= RINGS) rings.shift(); rings.push({ x, y, z, r, k, t: 0 }); },
    // at: where it goes ({ x, z, h, v }) and the water's height there, or null: nothing of it is in the water. light: 0..1 how light it is
    step(dt, at, y = 0, light = 1) {
      mat.uniforms.k.value = 0.5; mat.uniforms.c.value.setRGB(0.86, 0.93, 0.95).multiplyScalar(0.08 + 0.92 * light); since += dt; for (const t of trail) t.t += dt; while (trail.length && trail[trail.length - 1].t > 6) trail.pop();
      if (at && dial() > 0 && (!trail.length || Math.hypot(at.x - trail[0].x, at.z - trail[0].z) > 0.34)) { trail.unshift({ x: at.x, z: at.z, y, h: Math.atan2(Math.sin(at.h) * at.v, Math.cos(at.h) * at.v), v: Math.min(1, Math.abs(at.v) / 1.6), t: 0 }); if (trail.length > MOST) trail.pop(); }
      W.visible = trail.length > 2; if (W.visible) { const P = W.geometry.attributes.position, A = W.geometry.attributes.a; for (let s = 0; s < 2; s++) for (let i = 0; i < MOST; i++) { const q = trail[Math.min(i, trail.length - 1)], sg = s ? -1 : 1, e = R.long * 0.37, x0 = q.x + Math.sin(q.h) * e, z0 = q.z + Math.cos(q.h) * e, lx = Math.cos(q.h), lz = -Math.sin(q.h), mid = 0.14 + Math.min(0.36, q.t * 0.5) + q.t * 0.3, wide = 0.05 + q.t * 0.055, k = i >= trail.length ? 0 : q.v * Math.min(1, q.t * 3) * Math.max(0, 1 - q.t / 6) ** 1.6, o = (s * MOST + i) * 3; for (const j of [0, 1, 2]) { const d = mid + (j - 1) * wide * (j === 2 ? 0.7 : 1.4); P.setXYZ(o + j, x0 + lx * d * sg, q.y + 0.012, z0 + lz * d * sg); A.setX(o + j, j === 1 ? k * 0.8 : 0); } } P.needsUpdate = A.needsUpdate = true; }
      for (let i = rings.length; i--;) if ((rings[i].t += dt) > 1.9) rings.splice(i, 1); O.visible = rings.length > 0; if (O.visible) { const P = O.geometry.attributes.position, A = O.geometry.attributes.a; for (let r = 0; r < RINGS; r++) { const q = rings[r], k = q ? q.k * Math.max(0, 1 - q.t / 1.9) ** 1.5 * Math.min(1, q.t * 8) : 0, rad = q ? 0.08 + q.r * (1 - Math.exp(-q.t * 1.6)) * 1.4 : 0, w = 0.03 + (q ? q.t * 0.035 : 0); for (let i = 0; i < SEG; i++) for (const j of [0, 1, 2]) { const o = (r * SEG + i) * 3 + j, a = i / SEG * TAU, d = rad + (j - 1) * w; P.setXYZ(o, q ? q.x + Math.cos(a) * d : 0, q ? q.y + 0.014 : -99, q ? q.z + Math.sin(a) * d : 0); A.setX(o, j === 1 ? k * 0.9 : 0); } } P.needsUpdate = A.needsUpdate = true; }
    },
    get busy() { return trail.length > 0 || rings.length > 0; }, meshes: [W, O], dispose() { for (const m of [W, O]) { m.removeFromParent(); m.geometry.dispose(); } mat.dispose(); },
  };
}
