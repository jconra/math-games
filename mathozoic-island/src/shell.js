// AN EGG THAT BREAKS: the very egg that lay there, cut along its own edges into pieces: the crack runs from where the snout will come, one piece is pushed out, then the top goes in pieces that fall and lie, and the lower half stays
// a cup. Its inside is seen through the hole. Everything is this one egg's triangles, so nothing changes as it begins.
//   const S = makeShell(geometry, material, opts)      S.group, in the egg's own frame      S.crack(k)  how far the cracks have run, 0 to 1      S.first(k)  the first piece lifted, 0 to 1      S.burst(scene, i, floorY, push)  piece i flies
//   S.step(dt)     S.tops: the pieces that go, the first one first      S.hole(v)  the middle of the first hole, in the world      S.fade(k), S.dispose()
import * as THREE from 'three';

import { cut } from './shellcut.js?v=1';

const roll = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
export function makeShell(geometry, material, opts) {
  const g0 = geometry.index ? geometry.toNonIndexed() : geometry, { pieces, edges } = cut(g0.attributes.position.array, g0.attributes.color?.array || null, opts), group = new THREE.Group(), mat = material.clone(); mat.side = THREE.DoubleSide; const V = new THREE.Vector3(), Q = new THREE.Quaternion(), parts = pieces.map((p) => { const g = new THREE.BufferGeometry(), a = p.tris.map((v, i) => v - p.mid[i % 3]); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); if (p.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3)); const N = p.tris.map((v, i) => v / (i % 3 === 1 ? opts.long ** 2 : opts.wide ** 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.normalizeNormals(); const o = new THREE.Mesh(g, mat); o.position.set(...p.mid); o.castShadow = o.receiveShadow = true; group.add(o); return { ...p, o, home: o.position.clone(), v: null }; });
  // the cracks: a thin dark strip along each edge, just over the shell; so many of them are there as they have run
  const pos = [], w = Math.max(0.0009, opts.wide * 0.008); for (const e of edges) { const a = new THREE.Vector3(...e.a), b = new THREE.Vector3(...e.b), n = new THREE.Vector3(...e.out), s = b.clone().sub(a).cross(n).normalize().multiplyScalar(w), up = n.clone().multiplyScalar(0.0012); const q = [a.clone().sub(s), b.clone().sub(s), b.clone().add(s), a.clone().add(s)].map((p) => p.add(up)); for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i].x, q[i].y, q[i].z); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const cracks = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#20150c', side: THREE.DoubleSide })); cg.setDrawRange(0, 0); group.add(cracks);
  const first = parts.find((p) => p.first), tops = [first, ...parts.filter((p) => !p.first && p.up > -0.55).sort((p, q) => q.up - p.up)], flying = [];
  return {
    group, parts, tops, cracks, get count() { return parts.length; }, crack(k) { let n = 0; for (const e of edges) if (e.d <= k) n++; else break; cg.setDrawRange(0, k > 0 ? n * 6 : 0); },
    first(k) { if (!first.v) first.o.position.copy(first.home).addScaledVector(V.set(...first.way), k * opts.wide * 0.16); }, hole(out = new THREE.Vector3()) { return group.localToWorld(out.copy(first.home)); },
    // (off it goes, out from the egg and a little up; its cracks go with the shell that is left)
    burst(scene, p, floor, push = 1) { if (p.v) return; p.o.updateWorldMatrix(true, false); const at = p.o.getWorldPosition(new THREE.Vector3()), c = group.getWorldPosition(V); p.v = at.clone().sub(c).setY(0).normalize().multiplyScalar((0.32 + 0.3 * roll(p.mid[0] * 90, 4)) * push); p.v.y = 0.7 + 0.5 * roll(p.mid[2] * 90, 5); p.w = new THREE.Vector3(roll(p.mid[0] * 50, 6) - 0.5, roll(p.mid[1] * 50, 7) - 0.5, roll(p.mid[2] * 50, 8) - 0.5).multiplyScalar(11); scene.attach(p.o); p.floor = floor; p.age = 0; p.still = false; flying.push(p); if (!p.first) cracks.visible = false; },
    step(dt) { for (const p of flying) { if (p.still) continue; p.age += dt; p.v.y -= 9.8 * dt * 0.75; p.o.position.addScaledVector(p.v, dt); const l = p.w.length(); if (l > 1e-3) p.o.quaternion.premultiply(Q.setFromAxisAngle(V.copy(p.w).divideScalar(l), l * dt)); const y = p.floor(p.o.position.x, p.o.position.z) + 0.012; if (p.o.position.y < y && p.v.y < 0) { p.o.position.y = y; p.v.y *= -0.28; p.v.x *= 0.5; p.v.z *= 0.5; p.w.multiplyScalar(0.45); if (p.v.y < 0.12) p.still = true; } } },
    // (it goes: the pieces smaller and smaller, where they lie)
    fade(k) { for (const p of parts) p.o.scale.setScalar(Math.max(1e-3, 1 - k)); }, dispose() { group.removeFromParent(); for (const p of parts) { p.o.removeFromParent(); p.o.geometry.dispose(); } cg.dispose(); cracks.material.dispose(); mat.dispose(); },
  };
}
