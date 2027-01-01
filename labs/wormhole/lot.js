// THE CAR PARK before the lab's front doors: what is seen through the lobby's glass before the experiment. Asphalt with painted bays (drawn by the ground's own
// shader, world.js: LOT_GLSL), a few cars, a kerb, and a bank of bushes along its far end and its sides, high enough to hide the flat land behind them. None of it
// came through: it is there only before the experiment. Metres of the lab's plan; the doors look along +x.
//   const lot = await makeLot()      -> { group }, or null where its files did not come (the lab stands without it). Nothing of it moves or casts a shadow of its own
// The cars are the maker's own models (models/car.glb, models/truck.glb: light copies, in metres, along z). One model of a car is every car: its white paint is
// tinted, its glass, tyres and lamps are left. The bushes are pictures of real Flora Library shrubs (models/bushes.webp: three boxwoods and a holly), lit by the yard's sun.
// Cost: four drawings, about 50,000 triangles, 0.5 MB; and nothing wherever no opening shows the outside (lab.js look).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STAND } from './stand.js?v=1';
import { LOT, CARS, BANK, BANKS, ROAD, bushes } from './lotplan.js?v=1';

// the kerbs and the banks
const [X0, X1] = LOT.x, [Z0, Z1] = LOT.z, [NEAR, AWAY] = ROAD, f = (v) => v.toFixed(3);
function ground() {
  const P = [], C = [], I = [], stone = new THREE.Color(0x8f8f8a), earth = new THREE.Color(0x3d3020);
  const box = (x0, x1, z0, z1, y, c, slope = 0) => { const n = P.length / 3, q = [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [x0 + slope, y, z0 + slope], [x1 - slope, y, z0 + slope], [x1 - slope, y, z1 - slope], [x0 + slope, y, z1 - slope]]; for (const [a, b, d, e] of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) { const m = P.length / 3; for (const i of [a, b, d, e]) { P.push(...q[i]); C.push(c.r, c.g, c.b); } I.push(m, m + 1, m + 2, m, m + 2, m + 3); } return n; };
  for (const b of BANKS) box(b.x0, b.x1, b.z0, b.z1, BANK, earth, 0.9);
  const k = 0.16, y = 0.13; box(X1, X1 + k, Z0 - k, Z1 + k, y, stone); box(X0, X1, Z0 - k, Z0, y, stone); box(AWAY, X1, Z1, Z1 + k, y, stone); box(X0, NEAR, Z1, Z1 + k, y, stone);
  box(X0 - k, X0, Z0 - k, LOT.walk - 1.3, y, stone); box(X0 - k, X0, LOT.walk + 1.3, Z1 + k, y, stone);          // (lowered where the path comes)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })); m.name = 'lot kerbs'; return m;
}
// (each bush: two cards standing crosswise, a little turned from whoever stands in the lot, so that it has a thickness from any side)
function hedge(map) {
  const P = [], T = [], C = [], I = []; for (const b of bushes()) for (const t of [-0.5, 0.5]) {
    const a = Math.PI / 2 + b.turn + t, dx = Math.sin(a + Math.PI / 2) * b.wide / 2, dz = Math.cos(a + Math.PI / 2) * b.wide / 2, cell = b.cell, cx = cell === 3 ? [0.5 + 169 / 1024, 0.5 + 343 / 1024] : [(cell % 2) * 0.5 + 8 / 1024, (cell % 2) * 0.5 + 504 / 1024], v0 = 1 - ((cell >> 1) * 0.5 + 252 / 512), v1 = 1 - ((cell >> 1) * 0.5 + 12 / 512), [u0, u1] = b.flip ? [cx[1], cx[0]] : cx, n = P.length / 3;
    for (const [s, h, u, v] of [[-1, 0, u0, v0], [1, 0, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { P.push(b.x + dx * s, b.y + h * b.high, b.z + dz * s); T.push(u, v); C.push(b.shade, b.shade, b.shade * 0.96); } I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => { sh.uniforms.uGain = STAND.uGain; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGain;').replace('#include <opaque_fragment>', 'outgoingLight *= uGain;\n#include <opaque_fragment>'); };
  const mesh = new THREE.Mesh(g, m); mesh.name = 'lot bushes'; return mesh;
}
// the cars of one model, in one drawing
function parked(gltf, kind) {
  let src = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isMesh) src = o; }); const list = CARS.filter((c) => c.kind === kind), unit = src.matrixWorld.getMaxScaleOnAxis(), mat = src.material; mat.map.anisotropy = 4; mat.roughness = 0.38; mat.metalness = 0;
  const m = new THREE.InstancedMesh(src.geometry, mat, list.length), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(); m.name = 'lot ' + kind;
  list.forEach((a, i) => { m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(a.x, 0, a.z), q.setFromAxisAngle(up, a.turn), new THREE.Vector3(unit, unit, unit))); if (kind === 'car') m.setColorAt(i, c.setHex(a.paint)); }); m.computeBoundingSphere();
  // (only the paint takes the colour: what is light and has none of its own, and is no wheel)
  if (kind === 'car') mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvCar = position * ${f(unit)};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;').replace('#include <color_fragment>', `float carLow = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ), carTop = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) );
  float carWheel = min( length( vCar.yz - vec2( 0.37, -1.22 ) ), length( vCar.yz - vec2( 0.37, 1.39 ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vColor * ( 0.25 + 0.85 * carTop ), smoothstep( 0.20, 0.38, carLow ) * ( 1.0 - smoothstep( 0.18, 0.34, ( carTop - carLow ) / max( carTop, 0.001 ) ) ) * smoothstep( 0.37, 0.39, carWheel ) );`);
  };
  return m;
}
export async function makeLot() {
  try {
    const at = (n) => new URL(`models/${n}?v=1`, import.meta.url).href, L = new GLTFLoader(); const [car, truck, map] = await Promise.all([L.loadAsync(at('car.glb')), L.loadAsync(at('truck.glb')), new THREE.TextureLoader().loadAsync(at('bushes.webp'))]);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const group = new THREE.Group(); group.name = 'lot'; group.add(ground(), hedge(map), parked(car, 'car'), parked(truck, 'truck')); return { group };
  } catch (e) { console.warn('wormhole lab: no car park: ' + e.message); return null; }
}
