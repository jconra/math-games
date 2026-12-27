// A STONE, A STICK OR A VINE YOU PUT DOWN looks as the island's own loose ones do (labs/dino/looseshape.js: the very shapes, laid on the ground by the same sums; the colours are
// those of labs/dino/loosework.js, one to a corner here instead of worked out in a shader, with the moss it puts on what is turned up to the sky). For ground.js, which has a handful of them at the most.
//   LIES[id]   the sizes they come in, metres        lieOf(id, seed, k, p, heightAt) -> { geo, at (from the heap's own middle), q, size }: the k-th of a heap at p        lieMaterial()
import * as THREE from 'three';
import { shapesOf, poseOf, PART } from '../../labs/dino/looseshape.js?v=1';

export const LIES = { stone: [0.18, 0.12, 0.23], stick: [0.92, 0.84, 1.0], vine: [0.76, 0.7, 0.8] };
const MOSS = { [PART.rock]: ['#28301a', '#525f30', 0.85], [PART.bark]: ['#2f361c', '#56613a', 0.55] };
const HUES = { [PART.rock]: ['#4d4a42', '#7d786c'], [PART.bark]: ['#38322a', '#6e6650'], [PART.end]: ['#8a7a5e', '#b7a684'], [PART.stem]: ['#453b24', '#8b8450'], [PART.leaf]: ['#233a1f', '#4f7038'] }, kept = new Map(), A = new THREE.Color(), B = new THREE.Color(), D = new THREE.Color();
const noise = (x, y, z) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.55; return s - Math.floor(s); };
function shapeGeo(id, i) {
  const key = id + i; if (kept.has(key)) return kept.get(key); const S = shapesOf(id, 1), W = S.list[i], g = new THREE.BufferGeometry(), n = W.pos.length / 3, C = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { const [a, b] = HUES[Math.round(W.part[k])] || HUES[PART.rock], x = W.pos[k * 3], y = W.pos[k * 3 + 1], z = W.pos[k * 3 + 2], u = noise(Math.round(x * 14), Math.round(y * 14), Math.round(z * 14)); A.set(a).lerp(B.set(b), 0.25 + 0.6 * u); const m = MOSS[Math.round(W.part[k])]; if (m) { const w = noise(Math.round(x * 9) + 7, Math.round(y * 9), Math.round(z * 9)); A.lerp(B.set(m[0]).lerp(D.set(m[1]), u), m[2] * Math.min(1, Math.max(0, (W.nor[k * 3 + 1] - 0.15 + 0.35 * (w - 0.5)) / 0.4))); } A.multiplyScalar(0.55 + 0.45 * (W.ao ? W.ao[k] : 1)); C.set([A.r, A.g, A.b], k * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(W.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(W.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(S.idx || W.idx, 1)); kept.set(key, g); return g;
}
let sheet = null; export const lieMaterial = () => (sheet ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }));
export function lieOf(id, seed, k, p, heightAt) {
  const S = shapesOf(id, 1), i = seed % S.list.length, size = LIES[id][seed % 3], a = p.turn + k * 2.4, far = k ? { stone: 0.21, stick: 0.13, vine: 0.3 }[id] * (0.8 + 0.2 * k) : 0, dx = Math.cos(a) * far, dz = Math.sin(a) * far;
  const t = { kind: id, x: p.x + dx, z: p.z + dz, size, shape: i, turn: id === 'stick' ? p.turn + 0.35 * k : a, seed: noise(seed, k, 1), deep: id === 'stone' ? 0.14 : id === 'stick' ? 0.1 : 0 }, O = poseOf(t, heightAt); return { geo: shapeGeo(id, i), at: [dx, O.y - heightAt(p.x, p.z), dz], q: O.q, size };
}
