// THE SLEEPING DART'S OWN BODY, at its true size, its point up: for the bow the game's maker's own arrow with a round pod of berry juice bound on behind its head; for the rifle a short one, a pod, a needle and a tuft. In the lab's one
// material (items.js CELL). Plain geometry; how it looks as a thing of light in the pack is goodslook.js's.
//   dartShape(arrow) -> geometry      arrow: histools.js hisTool('arrow')          shortDart() -> geometry
import * as THREE from 'three';
import { CELL } from '../../labs/holo-ui/items.js?v=6';

const ball = (r, tall, y, n = 10, k = 7) => new THREE.LatheGeometry(Array.from({ length: k + 1 }, (_, j) => { const t = -Math.PI / 2 + j / k * Math.PI; return new THREE.Vector2(Math.max(0.0005, Math.cos(t) * r), y + Math.sin(t) * r * tall); }), n);
const turned = (profile, n = 8) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n), at = (g, x, z) => { g.translate(x, 0, z); return g; };
// a cord wound round it so many times
const wound = (r, y, n) => turned([[r * 0.8, y - n * 0.004], ...Array.from({ length: n * 2 + 1 }, (_, i) => [r * (i % 2 ? 1.12 : 0.96), y - n * 0.004 + i * 0.004]), [r * 0.8, y + n * 0.004]]);
// three small vanes at its end
function vanes(y0, y1, r) { const p = [], u = [], I = []; for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4, c = Math.cos(a), s = Math.sin(a), o = p.length / 3; for (const [q, y] of [[0.003, y1], [0.003, y0], [r, y0 - 0.008], [r * 0.9, y1 - 0.018]]) p.push(c * q, y, s * q); u.push(0, 0, 0, 1, 1, 1, 1, 0); I.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
function joined(L) {
  const g = new THREE.BufferGeometry(), n = L.reduce((s, [q]) => s + q.attributes.position.count, 0); for (const [k, z] of [['position', 3], ['normal', 3], ['uv', 2]]) { const out = new Float32Array(n * z); let o = 0; for (const [q] of L) { out.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(out, z)); }
  const C = new Float32Array(n), I = []; let o = 0; for (const [q, cell] of L) { if (cell == null) C.set(q.attributes.aCell.array, o); else C.fill(cell, o, o + q.attributes.position.count); for (const i of q.index.array) I.push(i + o); o += q.attributes.position.count; } g.setAttribute('aCell', new THREE.BufferAttribute(C, 1)); g.setIndex(I); return g;
}
// (his arrow is a stick with a bend in it: the pod sits on the wood where the head is tied on)
const POD = { x: 0.009, z: -0.003, y: 0.128, r: 0.026, tall: 1.55 };
export const dartShape = (arrow) => joined([[arrow, null], [at(ball(POD.r, POD.tall, POD.y), POD.x, POD.z), CELL.berry], [at(wound(0.018, POD.y - POD.r * POD.tall + 0.002, 3), POD.x, POD.z), CELL.cord], [at(wound(0.018, POD.y + POD.r * POD.tall - 0.002, 3), POD.x + 0.002, POD.z - 0.001), CELL.cord]]);
export const shortDart = () => joined([[turned([[0.0005, 0.1], [0.0022, 0.082], [0.0024, 0.03]], 6), CELL.steel], [ball(0.0125, 1.7, 0.018, 9), CELL.berry], [turned([[0.0005, -0.075], [0.0055, -0.074], [0.0055, 0.0]], 7), CELL.handle], [wound(0.0085, -0.004, 2), CELL.cord], [vanes(-0.078, -0.03, 0.019), CELL.white]]);
