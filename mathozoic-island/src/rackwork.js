// THE DRYING RACK AS IT IS DRAWN (rack.js): two crossed pairs of poles, three poles over them, all tied with rope; and the strips on it, meat or a split fish hung over the pole by its middle, wet and red when it is new, dark, hard and
// smaller when it is dry. All strips of a kind are one mesh.
//   rackModel(foot) -> Object3D        makeStrips() -> { group, set(on, look), dispose() }     look(i) -> { up: 0 to 1 how far strip i has unrolled, dry: 0 to 1, sway }        spot(i) -> [x, y, z] where strip i hangs over its pole, the rack's own
import * as THREE from 'three';
import { Maker, T, CELL as C } from '../../labs/holo-ui/items.js?v=6';
import { real, round } from './kinds.js?v=6';
import { RACK, HOLDS } from './rules_rack.js?v=1';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const [TOP, LOW] = [RACK.poles[0][0], RACK.poles[1][0]], OUT = 0.86, SPREAD = 0.52, lean = (y) => SPREAD * (1 - y / TOP);          // (how far a leg stands from the middle at that height)
export const spot = (i) => { const p = RACK.poles[Math.floor(i / RACK.each)], k = i % RACK.each; return [((k + 0.5) / RACK.each - 0.5) * RACK.wide + (p[1] ? 0.03 * Math.sign(p[1]) : 0), p[0] + 0.028, p[1]]; };
// (a turn of rope round a crossing: rings about an axis)
const tie = (m, x, y, z, rx, ry, rz, r = 0.05, w = 0.05) => { m.at(T(x, y, z, rx, ry, rz)); m.lathe([[r, -w], [r * 1.14, -w * 0.5], [r * 1.02, 0], [r * 1.15, w * 0.5], [r, w]], 9, C.rope, { u: 5, v: 1, eu: 8, ev: 2 }); m.end(); };
export function rackModel(foot) {
  const m = new Maker(), s = foot.seed, deep = (x, z) => foot.ground(x, z) - 0.2; let n = 0;
  for (const x of [-OUT, OUT]) for (const z of [-1, 1]) { const a = V(x + 0.05 * Math.sign(x), deep(x, z * SPREAD), z * SPREAD * 1.02), t = 1.13, b = V(x + 0.02 * z, TOP * t, -z * SPREAD * (t - 1)); round(m, a, b, 0.043, 0.032, s + 3 + n++); }
  // the poles that carry: one in the crossings, one on each side tied to the legs, their ends sticking out
  RACK.poles.forEach(([y, z], i) => round(m, V(-OUT - 0.17 - 0.04 * i, y + 0.008, z), V(OUT + 0.15 + 0.03 * i, y - 0.006, z), 0.031, 0.026, s + 11 + i));
  // a stick low down on each side that keeps the legs apart
  for (const x of [-OUT, OUT]) round(m, V(x + 0.045 * Math.sign(x), 0.34, -lean(0.34) - 0.12), V(x + 0.045 * Math.sign(x), 0.35, lean(0.34) + 0.12), 0.024, 0.021, s + 21 + x);
  for (const x of [-OUT, OUT]) { tie(m, x, TOP - 0.012, 0, 0.5, 0, Math.PI / 2, 0.052, 0.05); tie(m, x + 0.01, TOP - 0.03, 0, 0, 0.3, 0, 0.056, 0.04); for (const z of [-1, 1]) { tie(m, x, LOW, z * 0.215, 0.4 * z, 0, Math.PI / 2, 0.045, 0.045); tie(m, x + 0.03 * Math.sign(x), 0.345, z * lean(0.34), Math.PI / 2, 0, 0.2, 0.046, 0.035); } }
  return real(m);
}

// ---- a strip ---- over a pole: down in front, a little shorter behind; a section round as a thick leaf, its edges waved. meat: about as wide all along; fish: narrow at the tail (over the pole), wide at the belly
function strip(kind, seed) {
  const R = rnd(seed), F = RACK.long * (0.94 + 0.12 * R()), B = F * (kind ? 1 : 0.62 + 0.2 * R()), r = 0.034, path = [], N = 9, S = 8; for (let i = N; i >= 1; i--) path.push([r + 0.01, -F * i / N, i / N, 0]); for (let a = 0; a <= 4; a++) path.push([Math.cos(a / 4 * Math.PI) * r, Math.sin(a / 4 * Math.PI) * r, 0, a / 4]); for (let i = 1; i <= N; i++) path.push([-r - 0.01, -B * i / N, i / N, 1]);
  const wide = (u) => (kind ? 0.026 + 0.052 * Math.sin(Math.min(1, u * 1.05) * Math.PI * 0.72) ** 0.8 * (u > 0.93 ? 0.8 : 1) : 0.046 * (1 + 0.1 * Math.sin(u * 11 + seed) + 0.07 * Math.sin(u * 23 + seed * 2)) * (u > 0.95 ? 0.86 : 1)), thick = kind ? 0.008 : 0.0065, P = [], Q = [], I = [], w0 = R() * 6;
  path.forEach(([z, y, u, b], i) => { const w = wide(u), off = 0.005 * Math.sin(u * 5 + w0 + b * 2), bulge = 0.012 * Math.sin(u * 4.4 + w0) * u, q = path[Math.min(path.length - 1, i + 1)], p = path[Math.max(0, i - 1)], tz = q[0] - p[0], ty = q[1] - p[1], l = Math.hypot(tz, ty) || 1, nz = -ty / l, ny = tz / l; for (let k = 0; k <= S; k++) { const a = k / S * 2 * Math.PI, c = Math.cos(a), n = Math.sin(a), curl = (0.012 * c * c + 0.01 * c * Math.sin(u * 3 + w0)) * u; P.push(off + c * w, y + ny * (n * thick), z + nz * (n * thick + bulge * (z > 0 ? -1 : 1) - curl)); const e = Math.abs(c), g = kind ? 0.86 + 0.2 * e + 0.1 * Math.sin(u * 30) : 0.72 + 0.2 * e + 0.25 * Math.max(0, Math.sin(c * 4 + u * 2.5 + w0)) ** 2, fat = kind ? 0 : Math.max(0, Math.sin(c * 6.5 - u * 2 + w0 * 2)) ** 14 * 0.55; Q.push(g + fat * 0.6, g * (1 + 3.2 * fat), g * (1 + 2.8 * fat)); } });
  const W = S + 1; for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < S; k++) { const a = i * W + k; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } for (const [row, flip] of [[0, 1], [path.length - 1, 0]]) { const a0 = row * W; for (let k = 1; k < S - 1; k++) flip ? I.push(a0, a0 + k + 1, a0 + k) : I.push(a0, a0 + k, a0 + k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// (wet and dry, meat and fish: the light they give back, and how smooth)
export const LOOK = [{ wet: [0.14, 0.03, 0.025], dry: [0.075, 0.026, 0.014] }, { wet: [0.5, 0.37, 0.3], dry: [0.26, 0.125, 0.045] }];
let geos = null; const mats = () => (mats.m ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide }));
export function makeStrips() {
  geos ||= [strip(0, 5), strip(1, 9)]; const group = new THREE.Group(); group.name = 'strips'; const mesh = geos.map((g) => { const m = new THREE.InstancedMesh(g, mats(), HOLDS); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); group.add(m); return m; });
  const M = new THREE.Matrix4(), P = V(0, 0, 0), Q = new THREE.Quaternion(), S = V(1, 1, 1), E = new THREE.Euler(), K = new THREE.Color();
  return { group, mesh, set(on, look) {
    const n = [0, 0]; on.forEach((q, i) => { if (!q) return; const L = look(i, q); if (!(L.up > 0.01)) return; const [x, y, z] = spot(i), R = 0.5 + 0.5 * Math.sin(i * 7.3), c = LOOK[q[0]], d = L.dry; P.set(x + 0.02 * Math.sin(i * 4.1), y, z); Q.setFromEuler(E.set(L.sway || 0, 0.5 * (R - 0.5) + 0.35 * d * (R - 0.4) + (i % 2 && !q[0] ? Math.PI : 0), 0)); S.set((1 - 0.3 * d) * (0.92 + 0.16 * R), L.up * (1 - 0.13 * d) * (0.94 + 0.12 * R), 1 - 0.1 * d); const m = mesh[q[0]], k = n[q[0]]++; m.setMatrixAt(k, M.compose(P, Q, S)); m.setColorAt(k, K.setRGB(...c.wet.map((v, j) => (v + (c.dry[j] - v) * d) * (0.9 + 0.2 * R)))); });
    mesh.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
  }, dispose() { group.removeFromParent(); for (const m of mesh) m.dispose(); } };
}
