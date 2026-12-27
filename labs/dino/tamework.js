// WHAT TAMING DRAWS (Mathozoic Island, slice 5; taming.js says what and where): the berries in a hand, on the ground and in the trough, one mesh for all of them; the trough (trough.js) and the
// mark of light (tamemark.js), each loaded when it is first wanted. Nothing is made till there is something to draw.
//   const W = makeTameWork({ group, heightAt, say })      W.update(dt, camera, foods, trough, mark)      foods: [{ kind, x, y, z, n, first }]; mark: { x, y, z, trust } | null
import * as THREE from 'three';
import { hash01 } from './driver.js?v=10';
// a berry's size (metres), the most drawn in all, and at most in a hand, in a heap, in the trough; how high the trough's berries lie, how wide they spread
export const BERRY = { r: 0.024, most: 100, hand: 9, heap: 24, trough: 60, rim: 0.38, spread: 0.17 };
export function makeTameWork({ group, heightAt, say = () => {} }) {
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(); let ball = null, box = null, mark = null, looks = null; const pieces = new Map();
  function make() { ball = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38 }), BERRY.most); ball.frustumCulled = false; ball.castShadow = true; ball.name = 'berries held'; const c = new THREE.Color(), d = new THREE.Color('#e0301f'); for (let i = 0; i < BERRY.most; i++) ball.setColorAt(i, c.set('#7c0a10').lerp(d, 0.35 + 0.6 * hash01(i, 5, 2))); group.add(ball); }
  // (heaped: the middle ones higher; lay: each on the ground under it; long: along the trough)
  function pile(i, n, x, y, z, wide, o = {}) { const c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0); for (let j = 0; j < n && i < BERRY.most; j++, i++) { const r = wide * Math.sqrt((j + 0.4) / Math.max(4, n)), a = j * 2.4 + 0.7, px = Math.cos(a) * r * (o.long || 1), pz = Math.sin(a) * r * (o.long ? 0.75 : 1), up = o.flat ? 0.012 * hash01(j, 4, 4) : Math.max(0, wide - r) * 0.5, X = x + px * c + pz * s, Z = z - px * s + pz * c; ball.setMatrixAt(i, m4.compose(p3.set(X, (o.lay ? heightAt(X, Z) : y) + up + BERRY.r * 0.8, Z), q4.identity(), s3.setScalar(BERRY.r * (0.85 + 0.3 * hash01(j, 9, 3))))); } return i; }
  // (pieces of meat or fish, each as the page has it look: one mesh for each good, crosswise in a hand, side by side on the ground or along the trough)
  function laid(foods) {
    for (const q of pieces.values()) if (q.mesh) q.i = 0; for (const f of foods) { let q = pieces.get(f.good); if (!q) { const K = looks && looks(f.good); if (!K) continue; q = { mesh: new THREE.InstancedMesh(K.geometry, K.material, 24), size: K.size, lies: K.lies || 0.3, i: 0 }; q.mesh.castShadow = q.mesh.receiveShadow = true; q.mesh.frustumCulled = false; group.add(q.mesh); pieces.set(f.good, q); }
      for (let j = 0; j < f.n && q.i < 24; j++) { const s = q.size, hand = f.kind === 'hand', tr = f.kind === 'trough', c = Math.cos(f.turn || 0), d = Math.sin(f.turn || 0), l = tr ? (j % 6 - 2.5) * 0.17 : f.n > 1 ? (j - (f.n - 1) / 2) * s * 0.62 : 0, X = f.x + (hand ? 0 : c * l), Z = f.z + (hand ? 0 : -d * l), Y = hand ? f.y + s * q.lies * 0.8 + j * 0.05 : heightAt(X, Z) + (tr ? BERRY.rim + Math.floor(j / 6) * 0.08 : s * q.lies); q.mesh.setMatrixAt(q.i++, m4.compose(p3.set(X, Y, Z), q4.setFromEuler(E.set(hash01(j, 3, 1) * 0.3, (hand ? f.h || 0 : (f.turn || 0)) + 0.4 * (hash01(j, 7, 2) - 0.5), 0)), s3.setScalar(s * (0.94 + 0.12 * hash01(j, 5, 3))))); } }
    for (const q of pieces.values()) { q.mesh.count = q.i; q.mesh.visible = q.i > 0; if (q.i) q.mesh.instanceMatrix.needsUpdate = true; }
  }
  const E = new THREE.Euler(), berried = (f) => !f.good || f.good === 'berries';
  return {
    looks(fn) { looks = fn; },
    update(dt, camera, all, trough, at) {
      const foods = all.filter(berried), rest = all.length > foods.length ? all.filter((f) => !berried(f)) : []; for (const f of rest) f.turn = f.kind === 'trough' && trough ? trough.heading : 0.6; if (rest.length || pieces.size) laid(rest);
      let i = 0; if (foods.length && !ball) make(); for (const f of foods) i = f.kind === 'hand' ? pile(i, Math.min(BERRY.hand, f.n), f.x, f.y, f.z, 0.042) : f.kind === 'trough' ? pile(i, Math.min(BERRY.trough, f.n), f.x, heightAt(f.x, f.z) + BERRY.rim, f.z, BERRY.spread, { long: 3.1, flat: true, turn: trough ? trough.heading : 0 }) : pile(i, Math.min(BERRY.heap, f.n), f.x, 0, f.z, 0.07 + 0.01 * Math.min(BERRY.heap, f.first || f.n), { lay: true });
      if (ball) { ball.count = i; ball.visible = i > 0; if (i) ball.instanceMatrix.needsUpdate = true; }
      if (trough && !box) { box = 'coming'; import('./trough.js?v=4').then((m) => { box = m.makeTrough(); box.visible = false; group.add(box); }).catch((e) => say('The trough could not be drawn: ' + (e.message || e))); } if (box && box !== 'coming') { box.visible = !!trough; if (trough) { box.position.set(trough.x, heightAt(trough.x, trough.z), trough.z); box.rotation.y = trough.heading; } }
      if (at && !mark) { mark = 'coming'; import('./tamemark.js?v=2').then((m) => { mark = m.makeMark(); group.add(mark.o); }).catch((e) => say('The mark of light could not be drawn: ' + (e.message || e))); } if (mark && mark !== 'coming') mark.step(dt, at, at ? at.trust : 0);
    },
    dispose() { for (const q of pieces.values()) { group.remove(q.mesh); q.mesh.dispose(); } for (const o of [ball, box, mark && mark.o]) if (o && o.isObject3D) { group.remove(o); o.geometry.dispose(); o.material.dispose(); } },
  };
}
