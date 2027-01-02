// A WORK GLOVE, made in code: thick yellow leather, a red cuff with a seam, four fat fingers and a thumb, each on a joint of its own so that it flops. Life size (0.27 m long), its open end at 0 and its fingers along +y, the palm
// toward -z; a right one, and mirrored (left) the other.          const g = makeGlove({ left })          g.o (an Object3D)          g.flop(dt, shake) the fingers swing after every jolt (shake: how hard it is jolted, 0 to 1)
import * as THREE from 'three';
let parts = null; const MAT = {};
function made() {
  if (parts) return parts; const cap = (r, l, sx = 1, sz = 1) => { const g = new THREE.CapsuleGeometry(r, l, 4, 9); g.scale(sx, 1, sz); return g; };
  MAT.skin = new THREE.MeshStandardMaterial({ color: 0xe2b23c, roughness: 0.92 }); MAT.cuff = new THREE.MeshStandardMaterial({ color: 0xa63a26, roughness: 0.95, side: THREE.DoubleSide }); MAT.seam = new THREE.MeshStandardMaterial({ color: 0xe3cf9c, roughness: 0.95 });
  const palm = cap(0.047, 0.032, 1, 0.52); palm.translate(0, 0.122, 0); const cuff = new THREE.CylinderGeometry(0.05, 0.064, 0.085, 14, 1, true); cuff.scale(1, 1, 0.74); cuff.translate(0, 0.043, 0); const seam = new THREE.TorusGeometry(0.0505, 0.0045, 5, 16); seam.rotateX(Math.PI / 2); seam.scale(1, 1, 0.76); seam.translate(0, 0.085, 0);
  return (parts = { palm, cuff, seam, finger: [0.05, 0.062, 0.056, 0.042].map((l) => { const g = cap(0.0128, l, 1, 0.9); g.translate(0, l / 2 + 0.006, 0); return g; }), thumb: (() => { const g = cap(0.0145, 0.045, 1, 0.9); g.translate(0, 0.026, 0); return g; })() });
}
export function makeGlove({ left = false } = {}) {
  const P = made(), o = new THREE.Group(), body = new THREE.Group(), F = []; o.name = 'a work glove'; o.add(body); body.scale.x = left ? -1 : 1; const mesh = (g, m, to = body) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; to.add(q); return q; };
  mesh(P.palm, MAT.skin); mesh(P.cuff, MAT.cuff); mesh(P.seam, MAT.seam); const joint = (g, x, y, z, turn, bend) => { const j = new THREE.Group(); j.position.set(x, y, z); j.rotation.set(bend, 0, turn); body.add(j); mesh(g, MAT.skin, j); F.push({ j, bend, turn, a: 0, v: 0, own: 0.8 + F.length * 0.13 }); };
  P.finger.forEach((g, i) => joint(g, -0.0345 + i * 0.023, 0.163 - Math.abs(i - 1.4) * 0.004, 0, 0.1 - i * 0.07, -0.12 - i * 0.05)); joint(P.thumb, -0.043, 0.105, -0.008, 0.72, -0.25);
  return { o, flop(dt, shake = 0) { const d = Math.min(dt, 0.05); for (const f of F) { f.v += ((-60 * f.own) * f.a - 5 * f.v + shake * 55 * (Math.random() - 0.35)) * d; f.a = Math.max(-0.9, Math.min(0.5, f.a + f.v * d)); f.j.rotation.x = f.bend + f.a; f.j.rotation.z = f.turn + f.a * 0.25; } } };
}
