// THE NESTS, DRAWN (Mathozoic Island): a shallow bowl of earth on the ground as it lies, a rim round it, dead leaves on it (a heap of them over the eggs of some kinds), and the eggs half buried, each kind's own (eggkinds.js).
//   const W = makeNestwork({ group, heightAt, heightNow })      W.update(dt, camera, list)     list: [{ id, kind, x, z, eggs, up (0 to 1: how far it has come up out of the ground) }]
//   W.egg(kind) -> { geometry, material }     W.last(nest, eggs) -> where the egg that is taken next lies: { x, y, z, turn, lie }
// A nest is made when the eye comes within FAR of it and let go past that; it is one mesh, and its eggs one more.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EGGS, girth } from './eggkinds.js?v=1';

export const FAR = 130; const RINGS = [0, 0.3, 0.55, 0.75, 0.9, 1, 1.12, 1.3, 1.5], AROUND = 26, EARTH = ['#5b4a35', '#7a6549', '#463826'], LEAF = ['#6a5636', '#7d6a3c', '#57502c', '#8a7446', '#4d4a2a', '#6f7336'];
const dice = (n, s = 1) => { const v = Math.sin(n * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); }, seedOf = (id) => [...String(id)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 11), smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
// (its height over the ground at a share u of its bowl's way to the rim: hollow in the middle, up to the rim, and down outside into the ground)
export const hollow = (E, u) => (u <= 1 ? lerp(0.14, 1, smooth(u * u)) * E.rim : (1 - smooth((u - 1) / 0.5)) * E.rim - 0.03 * smooth((u - 1) / 0.5));
// WHERE EACH EGG LIES, by its number: { u, a (its place in the bowl), lie (0 standing on its end, 1 lying), turn, deep (a share of its thickness in the ground) }
export function layOf(kind, i) {
  const E = EGGS[kind], s = i + 1; if (E.nest === 'ring') { const n = Math.ceil(E.eggs / 2), pair = Math.floor(i / 2), a = pair / n * Math.PI * 2, off = (i % 2 ? 1 : -1) * E.wide * 0.62; return { x: Math.cos(a) * (E.bowl * 0.56) - Math.sin(a) * off, z: Math.sin(a) * (E.bowl * 0.56) + Math.cos(a) * off, lie: 1.18 + 0.12 * dice(s, 5), turn: a + (dice(s, 6) - 0.5) * 0.14, deep: 0.36 }; }
  // (a round of them, the last ones laid in the middle on top)
  const inner = E.eggs > 8 ? 3 : 1, out = E.eggs - inner, ring = i < out, n = ring ? out : inner, j = ring ? i : i - out, R = ring ? Math.max(E.bowl * 0.5, out * E.wide * 1.16 / (2 * Math.PI)) : inner > 1 ? E.wide * 0.68 : 0, a = j / n * Math.PI * 2 + (ring ? 0 : 0.5) + (dice(s, 2) - 0.5) * 0.12; return { x: Math.cos(a) * R, z: Math.sin(a) * R, lie: 0.35 + 0.55 * dice(s, 3), turn: a + (dice(s, 4) - 0.5) * 1.2, deep: 0.42 };
}
export function makeNestwork({ group, heightAt, fine = true }) {
  const made = new Map(), eggs = new Map(), look = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), C = new THREE.Color(), C2 = new THREE.Color(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), m4 = new THREE.Matrix4(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  // ONE EGG: lathe-turned about its long way (y), the blunt end down; specks of earth in its colours, more of them low
  function egg(kind) {
    let e = eggs.get(kind); if (e) return e; const E = EGGS[kind], pts = []; for (let i = 0; i <= 18; i++) { const t = 0.5 - 0.5 * Math.cos(i / 18 * Math.PI); pts.push(new THREE.Vector2(Math.max(i % 18 ? 0.0005 : 0, girth(E.form, t) * E.wide / 2), (t - 0.5) * E.long)); }
    const geometry = new THREE.LatheGeometry(pts, 28), P = geometry.attributes.position, col = new Float32Array(P.count * 3), k = seedOf(kind); C.set(E.colour); C2.set(E.spot);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) / E.wide, y = P.getY(i) / E.long, z = P.getZ(i) / E.wide, n = 0.5 + 0.25 * Math.sin(x * 23 + k) * Math.sin(z * 19 + y * 13) + 0.25 * Math.sin(x * 47 + z * 41 + y * 53 + k * 2), w = Math.min(0.62, Math.max(0, n - 0.42) * 0.7 + Math.max(0, -y - 0.1) * 0.35); col[i * 3] = lerp(C.r, C2.r, w); col[i * 3 + 1] = lerp(C.g, C2.g, w); col[i * 3 + 2] = lerp(C.b, C2.b, w); }
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); e = { geometry, material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }), long: E.long, wide: E.wide }; eggs.set(kind, e); return e;
  }
  // THE BOWL with its leaves: corners laid out once, over the ground, whose own height is put under them (seat)
  function make(N) {
    const E = EGGS[N.kind], s = seedOf(N.id), geos = [], P = [], col = [], I = []; const wob = (a) => 1 + 0.07 * Math.sin(a * 3 + s) + 0.05 * Math.sin(a * 5 + s * 2);
    RINGS.forEach((u, r) => { for (let i = 0; i < AROUND; i++) { const a = i / AROUND * Math.PI * 2, R = u * E.bowl * wob(a), lump = (dice(r * 40 + i + s, 7) - 0.5) * 0.05 * (u > 0.2 && u < 1.4 ? 1 : 0.2); P.push(Math.cos(a) * R, hollow(E, u) * (0.9 + 0.2 * dice(i + s, 8)) + lump * (E.rim / 0.2), Math.sin(a) * R); C.set(EARTH[0]).lerp(C2.set(u > 0.85 && u < 1.2 ? EARTH[1] : EARTH[2]), 0.25 + 0.5 * dice(r * 31 + i, s)); col.push(C.r, C.g, C.b); } });
    for (let r = 0; r < RINGS.length - 1; r++) for (let i = 0; i < AROUND; i++) { const a = r * AROUND + i, b = r * AROUND + (i + 1) % AROUND, c = a + AROUND, d = b + AROUND; I.push(a, b, c, b, d, c); }
    const bowl = new THREE.BufferGeometry(); bowl.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bowl.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); bowl.setIndex(I); bowl.computeVertexNormals(); geos.push(bowl.toNonIndexed());
    // (dead leaves, narrow ones, lying about and stuck in the rim; heaped over the eggs of some kinds, but for a gap in the middle where a few show)
    const heap = E.nest === 'heap', many = Math.round((heap ? 760 : 300) * (fine ? 1 : 0.5) * E.bowl), LP = [], LC = [], LN = []; const v = [0, 1, 2, 3].map(() => new THREE.Vector3()), nn = new THREE.Vector3();
    for (let i = 0; i < many; i++) {
      const d = (k) => dice(i * 7 + k + s, 9), a = d(1) * Math.PI * 2, u = heap ? 0.3 + 0.98 * Math.sqrt(d(2)) : d(13) < 0.25 ? 0.75 * d(2) : 0.74 + 0.56 * d(2), R = u * E.bowl * wob(a), up = heap && u < 1 ? E.rim * 0.62 * smooth((u - 0.3) / 0.25) * (1 - 0.55 * smooth((u - 0.6) / 0.5)) * (0.75 + 0.5 * d(3)) : 0, y = hollow(E, u) + up + 0.012 + 0.03 * d(4), l = 0.045 + 0.075 * d(5) * d(5) + (d(14) < 0.12 ? 0.08 : 0), w = Math.min(0.03, l * (0.2 + 0.22 * d(6))), t = a + Math.PI / 2 + (d(7) - 0.5) * 2.4, tilt = (d(8) - 0.5) * 0.9 - (u > 1 ? 0.25 : 0), roll = (d(10) - 0.5) * 0.9;
      qa.setFromAxisAngle(X, roll); q.setFromAxisAngle(Y, -t).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt)).multiply(qa); v[0].set(-l, 0, 0); v[1].set(0, 0.012, -w); v[2].set(l, 0, 0); v[3].set(0, 0.012, w); for (const p of v) p.applyQuaternion(q).add(p3.set(Math.cos(a) * R, y, Math.sin(a) * R)); nn.set(0, 1, 0).applyQuaternion(q);
      C.set(LEAF[Math.floor(d(11) * LEAF.length)]).multiplyScalar(0.75 + 0.45 * d(12)); for (const k of [0, 2, 1, 0, 3, 2]) { LP.push(v[k].x, v[k].y, v[k].z); LN.push(nn.x * 0.6, Math.abs(nn.y) * 0.6 + 0.4, nn.z * 0.6); LC.push(C.r, C.g, C.b); }
    }
    const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); leaves.setAttribute('normal', new THREE.Float32BufferAttribute(LN, 3)); leaves.setAttribute('color', new THREE.Float32BufferAttribute(LC, 3)); geos.push(leaves);
    const g = mergeGeometries(geos), mesh = new THREE.Mesh(g, look), e = egg(N.kind), clutch = new THREE.InstancedMesh(e.geometry, e.material, E.eggs + 12); mesh.receiveShadow = clutch.receiveShadow = true; clutch.castShadow = true; mesh.position.set(N.x, 0, N.z); clutch.frustumCulled = false; group.add(mesh, clutch); return { mesh, clutch, base: Float32Array.from(g.attributes.position.array), key: '', at: 0, y: [] };
  }
  // (onto the ground as it is drawn just now, finer near you: its corners each by the height under them)
  function seat(N, w) { const A = w.mesh.geometry.attributes.position, B = w.base; for (let i = 0; i < A.count; i++) { const x = B[i * 3], z = B[i * 3 + 2]; A.setY(i, heightAt(N.x + x, N.z + z) + B[i * 3 + 1]); } A.needsUpdate = true; w.mesh.geometry.computeBoundingSphere(); }
  function layEgg(N, i, up = 1) { const E = EGGS[N.kind], o = layOf(N.kind, i), u = Math.min(1, Math.hypot(o.x, o.z) / E.bowl), flat = Math.min(1, o.lie / (Math.PI / 2)), tall = lerp(E.long, E.wide, flat); q.setFromAxisAngle(Y, -o.turn).multiply(qa.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -o.lie)); p3.set(N.x + o.x, heightAt(N.x + o.x, N.z + o.z) + hollow(E, u) * up + tall * (0.5 - o.deep) - (1 - up) * 0.4, N.z + o.z); return { p: p3, q, o }; }
  return {
    egg, last(N, n) { const { p, o } = layEgg(N, n - 1); return { x: p.x, y: p.y, z: p.z, turn: o.turn, lie: o.lie }; },
    update(dt, camera, list) {
      const seen = new Set(); for (const N of list) {
        const d = Math.hypot(camera.position.x - N.x, camera.position.z - N.z); if (d > FAR * (made.has(N.id) ? 1.1 : 1)) continue; seen.add(N.id); let w = made.get(N.id); if (!w) made.set(N.id, w = make(N));
        const E = EGGS[N.kind], y = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => heightAt(N.x + a * E.bowl, N.z + b * E.bowl)), moved = y.some((v, i) => Math.abs(v - (w.y[i] ?? 1e9)) > 0.004); if (moved) { w.y = y; seat(N, w); } w.mesh.position.y = -(1 - smooth(N.up)) * (E.rim + 0.25);
        const key = N.eggs + ' ' + N.up.toFixed(2); if (moved || key !== w.key) { w.key = key; const n = Math.min(N.eggs, w.clutch.instanceMatrix.count); for (let i = 0; i < n; i++) { const e = layEgg(N, i, smooth(N.up)); w.clutch.setMatrixAt(i, m4.compose(e.p, e.q, s3.setScalar(1))); } w.clutch.count = n; w.clutch.instanceMatrix.needsUpdate = true; } w.mesh.castShadow = false; w.clutch.castShadow = d < 40;
      }
      for (const [id, w] of made) if (!seen.has(id)) { group.remove(w.mesh, w.clutch); w.mesh.geometry.dispose(); w.clutch.dispose(); made.delete(id); }
    },
    dispose() { for (const w of made.values()) { group.remove(w.mesh, w.clutch); w.mesh.geometry.dispose(); w.clutch.dispose(); } made.clear(); for (const e of eggs.values()) { e.geometry.dispose(); e.material.dispose(); } look.dispose(); },
  };
}
