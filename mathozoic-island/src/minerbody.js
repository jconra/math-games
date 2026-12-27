// THE ROBOT MINER AS IT MOVES: the game's maker's own model (assets/built/miner.glb: every triangle as he made it), its moving parts told apart (_PART), four legs that stay where they stood and step one after another
// when it moves on, an arm that brings its drill to a place, and red mud caked on its legs. One mesh with bones: one thing to draw. No rules here: miner.js says where it goes.
//   await load();  still() the thing as it is placed          const M = makeBody({ ground })          M.group: y 0 the ground it stands on, its front toward -z (the rock)          ground(x, z): the world's ground
//   M.pose(dt, { at: [x, z] the world's place under its middle, turn: the way +z of its square looks, lean: [ahead, up, aside, about], tip: the drill's point in the world | null, bite: 0..1 it shakes, spin, lit })
//   M.legs   the feet as they stand in the world      M.tip(v) where the drill's point is now
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MINER } from './rules_miner.js?v=1';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), S = MINER.size, UP = V(0, 1, 0);
// (his model, one long: ahead is +x. The arm's joints; the drill's own line; hip, knee and ankle of a front and a hind leg, and how far out to the side)
const ARM = { a: [0.155, 0.375], b: [0.283, 0.6], c: [0.432, 0.452], d: [0.488, 0.225] }, BIT = [[0.462, 0.295], [0.488, 0.225]], LEG = [{ h: [0.042, 0.24], k: [0.152, 0.142], a: [0.2, 0.1], sole: 0.019 }, { h: [-0.302, 0.265], k: [-0.375, 0.147], a: [-0.39, 0.085], sole: 0 }], OUT = 0.195, MID = V(-0.1, 0.36, 0);
const len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]), ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]), L1 = len(ARM.a, ARM.b), L2 = len(ARM.b, ARM.c), L3 = len(ARM.c, ARM.d), A1 = ang(ARM.a, ARM.b), A2 = ang(ARM.b, ARM.c), A3 = ang(ARM.c, ARM.d);
export const REST = { tip: ARM.d, points: A3 };
let file = null, got = null; export const load = () => (file ||= new GLTFLoader().loadAsync(new URL('../assets/built/miner.glb?v=1', import.meta.url).href).then((g) => {
  let o = null; g.scene.updateMatrixWorld(true); g.scene.traverse((q) => { if (q.isMesh) o = q; }); const from = o.geometry, geo = new THREE.BufferGeometry(), n = from.attributes.position.count, part = from.attributes._part, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  for (const k of ['position', 'normal', 'uv']) { const A = from.attributes[k], out = new Float32Array(n * A.itemSize); for (let i = 0; i < n; i++) for (let j = 0; j < A.itemSize; j++) out[i * A.itemSize + j] = A[['getX', 'getY'][j] || 'getZ'](i); geo.setAttribute(k, new THREE.BufferAttribute(out, A.itemSize)); }
  for (let i = 0; i < n; i++) { SI[i * 4] = part.getX(i); SW[i * 4] = 1; } geo.setIndex(from.index); geo.applyMatrix4(o.matrixWorld); geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); geo.computeBoundingSphere(); geo.computeBoundingBox(); geo.userData.kept = true; const map = o.material.map; if (map) map.anisotropy = 4; got = { geo, map }; return got;
}).catch((e) => { file = null; throw e; } /* (it did not come: it is asked for again) */));
// (its paint; the mud on its feet and up its legs, thick below and in splashes above, some on the drill; the lamps at its sides, dark without power)
function paint(lit) {
  const m = new THREE.MeshStandardMaterial({ map: got.map, roughness: 0.75, metalness: 0.1, side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => {
    sh.uniforms.uLit = lit; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOwn; uniform float uLit; float mudTone, mudOn;
float mh( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
float mn( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( mh( i ), mh( i + vec3( 1, 0, 0 ) ), f.x ), mix( mh( i + vec3( 0, 1, 0 ) ), mh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( mh( i + vec3( 0, 0, 1 ) ), mh( i + vec3( 1, 0, 1 ) ), f.x ), mix( mh( i + vec3( 0, 1, 1 ) ), mh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ float n = mn( vOwn * 26.0 ) * 0.6 + mn( vOwn * 61.0 ) * 0.4, high = vOwn.y + ( n - 0.5 ) * 0.16; mudOn = 1.0 - smoothstep( 0.075, 0.105, high ); mudOn = max( mudOn, ( 1.0 - smoothstep( 0.16, 0.3, vOwn.y ) ) * smoothstep( 0.64, 0.7, mn( vOwn * 34.0 + 7.0 ) ) * 0.95 );
  if ( vOwn.x > 0.4 ) mudOn = max( mudOn, ( 1.0 - smoothstep( 0.27, 0.36, high ) ) * 0.75 ); mudTone = 0.75 + 0.5 * mn( vOwn * 90.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.26, 0.095, 0.045 ) * mudTone, mudOn ); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 1.0, mudOn );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec3 c = diffuseColor.rgb; float lamp = smoothstep( 0.5, 0.75, min( c.r, c.g ) ) * smoothstep( 0.12, 0.3, c.b ) * step( vOwn.x, 0.13 ) * step( 0.27, vOwn.y ) * step( 0.13, abs( vOwn.z ) ); diffuseColor.rgb *= 1.0 - lamp * 0.75; totalEmissiveRadiance += vec3( 1.0, 0.62, 0.2 ) * lamp * uLit * 1.6; }');
  }; m.customProgramCacheKey = () => 'robot miner'; return m;
}

// (as it stands in the plan's light and while it rises out of it: as he made it, one still shape)
let plain = null; export function still() { plain ||= paint({ value: 0 }); const o = new THREE.Mesh(got.geo, plain); o.rotation.y = Math.PI / 2; o.scale.setScalar(S); o.castShadow = o.receiveShadow = true; const g = new THREE.Group(); g.add(o); return g; }

export function makeBody({ ground }) {
  const lit = { value: 0 }, mat = paint(lit), group = new THREE.Group(), inner = new THREE.Group(), mesh = new THREE.SkinnedMesh(got.geo, mat), bones = Array.from({ length: 17 }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }); mesh.add(...bones); mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'robot miner';
  // (in its square it looks toward -z: his +x)
  inner.rotation.y = Math.PI / 2; inner.scale.setScalar(S); inner.add(mesh); group.add(inner); let spin = 0, shake = 0, t = 0;
  const B = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), T1 = new THREE.Matrix4(), T2 = new THREE.Matrix4(), IN = new THREE.Matrix4(), P = V(), H = V(), K = V(), A = V(), D = V(), X = V(), Y = V(), W = V();
  const feet = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([l, s], i) => ({ L: LEG[l], s, i, at: null, from: V(), to: V(), t: 1 }));
  // where a foot stands when it stands easy, in the world: [x, z] its middle, turn
  const easy = (f, at, turn, out) => { const x = f.L.a[0] * S, z = f.s * OUT * S, c = Math.cos(turn), n = Math.sin(turn), lx = z, lz = -x; out.set(at[0] + lx * c + lz * n, 0, at[1] - lx * n + lz * c); out.y = ground(out.x, out.z); return out; };
  // a bone that turned from one pair of places to another: rest p -> q, by a quaternion
  const lay = (b, rest, now, q) => { T1.compose(now, q, X.set(1, 1, 1)); T2.makeTranslation(-rest[0], -rest[1], -rest[2]); bones[b].matrix.multiplyMatrices(T1, T2); };
  const q1 = new THREE.Quaternion(), d0 = V(), d1 = V();
  function legs(dt, at, turn) {
    // (one at a time, the one that is farthest from where it would stand easy; the opposite one may follow before it is quite down)
    const air = feet.filter((f) => f.t < 1); let far = 0.05, go = null; for (const f of feet) { easy(f, at, turn, W); if (!f.at) { f.at = W.clone(); f.t = 1; } if (f.t < 1) { f.to.copy(W); continue; } const d = Math.hypot(W.x - f.at.x, W.z - f.at.z); if (d > far && (!air.length || (air.length === 1 && air[0].t > 0.7 && air[0].i + f.i === 3))) { far = d; go = f; } }
    if (go) { go.from.copy(go.at); easy(go, at, turn, go.to); go.t = 0; M.stepped = go; } for (const f of feet) if (f.t < 1) { f.t = Math.min(1, f.t + dt / 0.42); const k = f.t * f.t * (3 - 2 * f.t); f.at.lerpVectors(f.from, f.to, k); f.at.y += Math.sin(Math.PI * f.t) * 0.11; if (f.t >= 1) { f.at.copy(f.to); M.put = f; } }
  }
  const M = {
    group, mesh, lit, get legs() { return feet.map((f) => f.at); }, stepped: null, put: null, tipAt: V(),
    pose(dt, { at, turn, lean = [0, 0, 0, 0], tip = null, points = null, bite = 0, spins = 0, on = 0 }) {
      t += dt; M.stepped = M.put = null; lit.value += (on - lit.value) * (1 - Math.exp(-dt * 6)); spin += spins * dt; shake = bite; legs(dt, at, turn); let mean = 0; for (const f of feet) mean += (f.t < 1 ? f.to.y : f.at.y) / 4; const hi = (feet[0].at.y + feet[1].at.y) / 2, lo = (feet[2].at.y + feet[3].at.y) / 2; M.level = M.level == null ? mean : M.level + (mean - M.level) * (1 - Math.exp(-dt * 5));
      group.position.set(at[0], M.level, at[1]); group.rotation.y = turn; group.updateMatrixWorld(true); IN.copy(mesh.matrixWorld).invert();
      const j = shake * 0.0028, tilt = clamp((hi - lo) / (0.6 * S), -0.16, 0.16); E.set(j * 2 * Math.sin(t * 131), lean[3], tilt * 0.8 + j * 1.5 * Math.sin(t * 173)); Q.setFromEuler(E); P.copy(MID).add(W.set(lean[0] / S + j * Math.sin(t * 157), lean[1] / S - 0.012 + j * Math.cos(t * 143), lean[2] / S)); T1.compose(P, Q, X.set(1, 1, 1)); T2.makeTranslation(-MID.x, -MID.y, -MID.z); B.multiplyMatrices(T1, T2); bones[0].matrix.copy(B);
      // the arm, in its own upright plane: the tip where it is wanted (as far as it reaches), the drill along `points`
      let tx = ARM.d[0], ty = ARM.d[1]; if (tip) { W.copy(tip).applyMatrix4(IN).applyMatrix4(T2.copy(B).invert()); tx = W.x; ty = W.y; } const p = points ?? A3, wx = tx - Math.cos(p) * L3 - ARM.a[0], wy = ty - Math.sin(p) * L3 - ARM.a[1], r = clamp(Math.hypot(wx, wy), Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.004), dir = Math.atan2(wy, wx), a1 = dir + Math.acos(clamp((L1 * L1 + r * r - L2 * L2) / (2 * L1 * r), -1, 1)), bx = ARM.a[0] + Math.cos(a1) * L1, by = ARM.a[1] + Math.sin(a1) * L1, cx = ARM.a[0] + Math.cos(dir) * r, cy = ARM.a[1] + Math.sin(dir) * r, a2 = Math.atan2(cy - by, cx - bx);
      const part = (b, rest, x, y, a) => { q1.setFromAxisAngle(W.set(0, 0, 1), a); lay(b, [rest[0], rest[1], 0], W.set(x, y, 0), q1); bones[b].matrix.premultiply(B); }; part(1, ARM.a, ARM.a[0], ARM.a[1], a1 - A1); part(2, ARM.b, bx, by, a2 - A2); part(3, ARM.c, cx, cy, p - A3);
      // (the bit turns about its own line, on the end of the drill)
      D.set(BIT[1][0] - BIT[0][0], BIT[1][1] - BIT[0][1], 0).normalize(); q1.setFromAxisAngle(D, spin); lay(4, [BIT[0][0], BIT[0][1], 0], W.set(BIT[0][0], BIT[0][1], 0), q1); bones[4].matrix.premultiply(bones[3].matrix); M.tipAt.set(cx + Math.cos(p) * L3, cy + Math.sin(p) * L3, 0).applyMatrix4(B).applyMatrix4(mesh.matrixWorld);
      // the legs: hip with the body, ankle over the foot where it stands, the knee up and out between them
      for (const f of feet) {
        const { h, k, a, sole } = f.L, z = f.s * OUT, l1 = len(h, k), l2 = len(k, a), b = 5 + f.i * 3; H.set(h[0], h[1], z).applyMatrix4(B); A.copy(f.at).applyMatrix4(IN); A.y += a[1] - sole * 0.2; D.subVectors(A, H); const l = clamp(D.length(), 0.05, l1 + l2 - 0.0008); D.normalize(); const c = clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1), s = Math.sqrt(1 - c * c); Y.copy(UP).addScaledVector(D, -D.y).normalize(); K.copy(H).addScaledVector(D, l1 * c).addScaledVector(Y, l1 * s);
        d0.set(k[0] - h[0], k[1] - h[1], 0).normalize(); d1.subVectors(K, H).normalize(); q1.setFromUnitVectors(d0, d1); lay(b, [h[0], h[1], z], H, q1); d0.set(a[0] - k[0], a[1] - k[1], 0).normalize(); d1.subVectors(A, K).normalize(); q1.setFromUnitVectors(d0, d1); lay(b + 1, [k[0], k[1], z], K, q1); q1.setFromAxisAngle(W.set(0, 0, 1), tilt); lay(b + 2, [a[0], a[1], z], A, q1);
      }
      for (const b of bones) b.matrixWorldNeedsUpdate = true; mesh.updateMatrixWorld(true);
    },
    dispose() { mat.dispose(); mesh.skeleton.dispose(); group.removeFromParent(); },
  };
  for (const [i, b] of bones.entries()) { b.name = 'part' + i; b.matrix.identity(); } return M;
}
