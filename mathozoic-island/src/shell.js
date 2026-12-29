// AN EGG THAT BREAKS: the very egg that lay there, cut along its own edges into pieces: the crack runs from where the first piece will go, that one is pushed out, then the others of the top half, one by one; each falls, and lies where it fell, on the lid or
// on the ground, touching it. The lower half stays: a cup, and its baby curled up in it. Everything is this one egg's triangles, so nothing changes as it begins.
//   const S = makeShell(geometry, material, opts)      S.group, in the egg's own frame      S.crack(k)  how far the cracks have run, 0 to 1      S.first(k)  the first piece lifted, 0 to 1      S.burst(scene, p, floor, to)  that piece goes; floor(x, z): how high what it falls on is; to(x, z, r) -> [x, z]: where it may come to lie, that would come to lie there and reaches so far
//   S.step(dt)     S.tops: the pieces that go, the first one first      S.fade(k), S.dispose()          opts: cut's (shellcut.js), and cup: pieces lower on the egg than this stay
import * as THREE from 'three';

import { cut } from './shellcut.js?v=1';

const roll = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }, CUP = -0.3, G = 9.8, SLIDES = 7, Y = new THREE.Vector3(0, 1, 0);
export function makeShell(geometry, material, opts) {
  const g0 = geometry.index ? geometry.toNonIndexed() : geometry, { pieces, edges } = cut(g0.attributes.position.array, g0.attributes.color?.array || null, opts), group = new THREE.Group(), mat = material.clone(); mat.side = THREE.DoubleSide; const V = new THREE.Vector3(), Q = new THREE.Quaternion(), parts = pieces.map((p) => { const g = new THREE.BufferGeometry(), a = p.tris.map((v, i) => v - p.mid[i % 3]); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); if (p.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3)); const N = p.tris.map((v, i) => v / (i % 3 === 1 ? opts.long ** 2 : opts.wide ** 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.normalizeNormals(); const o = new THREE.Mesh(g, mat); o.position.set(...p.mid); o.castShadow = o.receiveShadow = true; group.add(o); return { ...p, o, home: o.position.clone(), v: null }; });
  // the cracks: a thin dark strip along each edge, just over the shell; so many of them are there as they have run
  const pos = [], w = Math.max(0.0009, opts.wide * 0.008); for (const e of edges) { const a = new THREE.Vector3(...e.a), b = new THREE.Vector3(...e.b), n = new THREE.Vector3(...e.out), s = b.clone().sub(a).cross(n).normalize().multiplyScalar(w), up = n.clone().multiplyScalar(0.0012); const q = [a.clone().sub(s), b.clone().sub(s), b.clone().add(s), a.clone().add(s)].map((p) => p.add(up)); for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i].x, q[i].y, q[i].z); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const cracks = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#20150c', side: THREE.DoubleSide })); cg.setDrawRange(0, 0); group.add(cracks);
  // (from the first piece round and down: what goes next lies beside what has gone)
  const first = parts.find((p) => p.first), near = (p) => p.way.reduce((s, v, i) => s + v * first.way[i], 0) + p.up * 0.6, tops = [first, ...parts.filter((p) => !p.first && p.up > (opts.cup ?? CUP)).sort((p, q) => near(q) - near(p))], flying = [];
  // (the corners of a piece, each once, and the middles between them: what it lies on is asked for at them)
  const corners = (p) => { if (p.pts) return p.pts; const S = new Set(), A = p.o.geometry.attributes.position.array, o = []; for (let i = 0; i < A.length; i += 3) { const k = [A[i], A[i + 1], A[i + 2]].map((v) => Math.round(v * 500)).join(); if (!S.has(k)) { S.add(k); o.push(A[i], A[i + 1], A[i + 2]); } } for (let i = 0; i < A.length; i += 9) o.push(...[0, 1, 2].map((k) => (A[i + k] + A[i + 3 + k] + A[i + 6 + k]) / 3)); return (p.pts = o); };
  function under(p) { const A = corners(p); let deep = -9; for (let i = 0; i < A.length; i += 3) { V.set(A[i], A[i + 1], A[i + 2]).applyQuaternion(p.o.quaternion).add(p.o.position); const d = p.floor(V.x, V.z) - V.y; if (d > deep) deep = d; } return deep; }
  return {
    group, parts, tops, cracks, get count() { return parts.length; }, crack(k) { let n = 0; for (const e of edges) if (e.d <= k) n++; else break; cg.setDrawRange(0, k > 0 ? n * 6 : 0); },
    first(k) { if (!first.v) first.o.position.copy(first.home).addScaledVector(V.set(...first.way), k * opts.wide * 0.13); },
    // (off it goes, over the side; its cracks go with the shell that is left)
    burst(scene, p, floor, to = null) { if (p.v) return; p.o.updateWorldMatrix(true, false); const at = p.o.getWorldPosition(new THREE.Vector3()), c = group.getWorldPosition(V); p.v = at.clone().sub(c).setY(0); if (p.v.length() < 0.012) p.v.set(roll(p.mid[0] * 90, 1) - 0.5, 0, roll(p.mid[2] * 90, 2) - 0.5); p.v.normalize().multiplyScalar(0.16 + opts.wide * 0.9 + 0.14 * roll(p.mid[0] * 90, 4)); p.v.y = 0.42 + 0.3 * roll(p.mid[2] * 90, 5);
      // (as long as it falls and then slides, it goes on its way: so fast that it comes to lie where there is room for it)
      if (to) { const A = corners(p); let r = 0; for (let i = 0; i < A.length; i += 3) r = Math.max(r, Math.hypot(A[i], A[i + 1], A[i + 2])); const T = (p.v.y + Math.sqrt(p.v.y ** 2 + 2 * G * Math.max(0.02, at.y - floor(at.x, at.z)))) / G + 1 / SLIDES, [x, z] = to(at.x + p.v.x * T, at.z + p.v.z * T, r); p.v.x = (x - at.x) / T; p.v.z = (z - at.z) / T; }
      const out = p.v.clone().setY(0); /* (over it goes, the way it falls) */ p.w = Y.clone().cross(out).normalize().multiplyScalar(4 + 5 * roll(p.mid[0] * 50, 6)); scene.attach(p.o); p.floor = floor; p.still = false; p.lain = 0; flying.push(p); if (!p.first) cracks.visible = false; },
    // (it falls; where it first touches it rocks down on to its hollow or its back, and lies. Its lowest corner is on what is under it, never in it and never over it)
    step(dt) {
      for (const p of flying) {
        if (p.still) continue; p.v.y -= G * dt; p.o.position.addScaledVector(p.v, dt); const l = p.w.length(); if (!p.lain && l > 1e-3) p.o.quaternion.premultiply(Q.setFromAxisAngle(V.copy(p.w).divideScalar(l), l * dt));
        if (p.lain) { p.lain += dt; const n = V.set(...p.way).normalize().applyQuaternion(p.o.quaternion), s = n.y < 0 ? -1 : 1; Q.setFromUnitVectors(n.multiplyScalar(s), Y); p.o.quaternion.premultiply(new THREE.Quaternion().slerp(Q, 1 - Math.exp(-dt * 9))); const f = Math.exp(-dt * SLIDES); p.v.x *= f; p.v.z *= f; }
        const d = under(p); if (d > 0) { p.o.position.y += d; if (p.v.y < 0) p.v.y *= p.lain ? 0 : -0.22; p.lain ||= 1e-3; } if (p.lain > 1.1 && d > -0.002) { p.still = true; }
      }
    },
    // (it goes: the pieces smaller and smaller, where they lie)
    fade(k) { for (const p of parts) p.o.scale.setScalar(Math.max(1e-3, 1 - k)); }, dispose() { group.removeFromParent(); for (const p of parts) { p.o.removeFromParent(); p.o.geometry.dispose(); } cg.dispose(); cracks.material.dispose(); mat.dispose(); },
  };
}
