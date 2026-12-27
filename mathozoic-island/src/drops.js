// A SMALL SPLASH: drops thrown up where something goes into the water, and those that run off what comes out of it. One draw for all of them; each is stretched along its way and gone as it is back at the
// water (the land's own bits, felled.js, lie where they fall: chips of wood and stone do, water does not). The rings on the water are the water's own (labs/dino/water.js stirUp).
//   const D = makeDrops(scene, { most: 72 })      D.burst([x, y, z], n, { up, out, size, wide })  y: the water's height      D.fall([x, y, z], n, to)  let go of up there, down to the height `to`      D.step(dt), D.dispose()
import * as THREE from 'three';
export function makeDrops(scene, { most = 72, rand = Math.random } = {}) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xc4dade, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false }), most), L = []; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = 4; scene.add(mesh);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), W = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3(), add = (d) => { if (L.length >= most) L.shift(); L.push(d); };
  return {
    mesh, list: L,
    burst([x, y, z], n, { up = 1.9, out = 0.7, size = 0.011, wide = 0.05 } = {}) { for (let i = 0; i < n; i++) { const a = rand() * 6.283, r = wide * (0.4 + rand()), k = 0.35 + 0.65 * rand(); add({ x: x + Math.cos(a) * r, y: y + 0.01, z: z + Math.sin(a) * r, vx: Math.cos(a) * out * (1.2 - k * 0.7) * (0.6 + rand() * 0.8), vy: up * k, vz: Math.sin(a) * out * (1.2 - k * 0.7) * (0.6 + rand() * 0.8), r: size * (0.45 + rand() * rand() * 1.3), to: y }); } },
    fall([x, y, z], n, to) { for (let i = 0; i < n; i++) add({ x: x + (rand() - 0.5) * 0.06, y: y - rand() * 0.04, z: z + (rand() - 0.5) * 0.06, vx: 0, vy: -0.1 * rand(), vz: 0, r: 0.005 + rand() * 0.005, to }); },
    step(dt) {
      for (let i = L.length; i--;) { const d = L[i]; d.vy -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < d.to) L.splice(i, 1); }
      mesh.count = L.length; mesh.visible = L.length > 0; if (!L.length) return; L.forEach((d, i) => { W.set(d.vx, d.vy, d.vz); const v = W.length(); Q.setFromUnitVectors(UP, W.divideScalar(v || 1)); const k = 1 + Math.min(1.6, v * 0.45); M.compose(P.set(d.x, d.y, d.z), Q, S.set(d.r, d.r * k, d.r)); mesh.setMatrixAt(i, M); }); mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); },
  };
}
