// CURLED UP IN A BALL, as a baby lies in its egg: a pose of its own for each baby's own skeleton, nose to tail, legs folded under it. Only its joints turn, none of its bones is moved or made longer, so no skin is pulled. It is laid
// over whatever clip the body is in, as much of it as is asked for: out of it part by part, it gets up; and with its head up it looks at a place. (Mathozoic Island's hatch.js, as taming.js `led.laid`.)
//   curlOn(B, { k, up, to, breath })    after the body is posed, each frame: k 1 curled .. 0 not (or { head, body, legs, tail }, each its own); up 0 .. 1: its head raised out of the ball, looking at `to` (x, y, z in the world); breath -1 .. 1
//   curlOn(B, null)    given back as it was            inEgg(model, scale, heading)  -> { x, y, z }: from its feet's middle to the middle of the ball, turned that way (put that on the egg's middle, and it lies in the egg)
//   bellyOf(M)  -> { x, y, z, deep }: standing, the middle of its body, and how far under that its belly is: where hands hold it      CURL[model]        its table; tests/curl.test.mjs has every one of them in its own egg, all of it
import * as THREE from 'three';

// THE TABLE, by the baby's model. All turns in degrees, about the way it stands: [nose down, to its left, over on its right side]; where a part has several bones (neck, tail) it is the whole part's turn, shared among them.
//   chest, neck, head      tail: [down, round to its left (minus), how much more of that toward its tip than at its root, -1 to 1]      lies: how the whole of it lies
//   fore, hind             the legs, both sides alike: [upper leg back, out, shin, foot, toes] ; an arm: [upper arm, out, forearm, hand]
//   mid                    the middle of the ball, in the model's own measure from the middle of its feet: x to its left, y up, z ahead
//   along                  the way the longer side of the ball lies, from straight ahead round to its left: the way its egg lies round it
//   seen                   from this way (the same) its face is seen best      lifts: how steeply its neck goes up as it raises its head
// (found by trying: as big as it can be in its egg, no part through another, no joint past its bend, its chin down by the end of its tail, its face to the outside; then to whole degrees)
export const CURL = {
  AnkylosaurusBaby:       { chest: [32, 30, -3], neck: [-13, 31, 22], head: [42, 38, -25], tail: [-60, -201, -0.38], fore: [18, -11, -126, 75], hind: [-37, -9, 81, -84, 50], lies: [5, 0, 12], mid: [0.018, 0.18, 0.142], along: 25, seen: 40, lifts: 22 },
  GallimimusBaby:         { chest: [4, 30, -14], neck: [76, 138, -24], head: [-7, -10, -25], tail: [-60, -273, 0.13], fore: [49, -5, -8, 0], hind: [-80, -14, 101, -100, 13], lies: [28, 0, 4], mid: [0.072, 0.211, 0.323], along: 89, seen: 80, lifts: 60 },
  LongNeckBaby:           { chest: [32, 30, -14], neck: [-30, 80, -24], head: [39, 38, -25], tail: [24, -232, -0.35], fore: [88, 5, -135, 37], hind: [-72, -14, 60, -100, 43], lies: [28, 0, -13], mid: [0.113, 0.16, 0.231], along: 88, seen: 85, lifts: 60 },
  OviraptorBaby:          { chest: [32, 30, -14], neck: [-17, 27, -24], head: [-20, 38, -18], tail: [29, -272, -0.23], fore: [50, -7, -36, 31], hind: [-80, -14, 79, -100, 43], lies: [28, 0, -14], mid: [0.162, 0.181, 0.372], along: 47, seen: 40, lifts: 50 },
  PachycephalosaurusBaby: { chest: [32, -5, 14], neck: [-30, 76, -24], head: [42, 38, -25], tail: [70, -272, -0.5], fore: [6, 14, -14, 5], hind: [-80, -3, 109, -100, 27], lies: [28, 0, 7], mid: [-0.039, 0.25, 0.424], along: 154, seen: 35, lifts: 45 },
  ParasaurolophusBaby:    { chest: [16, 30, -14], neck: [-30, 88, -24], head: [26, 38, -25], tail: [-36, -238, -0.04], fore: [15, -4, -135, 22], hind: [-72, -11, 83, -76, 50], lies: [28, 0, -8], mid: [0.085, 0.239, 0.257], along: 131, seen: 65, lifts: 45 },
  SpinosaurusBaby:        { chest: [7, 30, -14], neck: [-5, 160, -24], head: [19, -8, -5], tail: [-9, -272, -0.14], fore: [50, -10, 0, 35], hind: [-31, -14, 87, -100, 8], lies: [24, 0, -13], mid: [0.177, 0.219, 0.289], along: 65, seen: 65, lifts: 50 },
  StegosaurusBaby:        { chest: [32, -5, -5], neck: [-25, 58, 24], head: [16, 31, -6], tail: [-35, -237, -0.06], fore: [59, -14, -79, 0], hind: [-23, 0, 120, -68, 24], lies: [-10, 0, 1], mid: [0.044, 0.321, 0.015], along: 14, seen: 50, lifts: 35 },
  TrexBaby:               { chest: [-10, 30, 14], neck: [62, 80, -24], head: [-20, -10, -25], tail: [-21, -273, -0.44], fore: [44, 7, -2, 7], hind: [-80, -7, 118, -100, 50], lies: [8, 0, 8], mid: [-0.022, 0.389, 0.278], along: 124, seen: 50, lifts: 45 },
  TriceratopsBaby:        { chest: [32, 0, -5], neck: [-13, 80, 24], head: [29, 38, -25], tail: [-60, -191, 0.3], fore: [10, -14, -129, 26], hind: [-72, -1, 60, -67, 50], lies: [6, 0, 2], mid: [0.055, 0.258, 0.114], along: 172, seen: 50, lifts: 25 },
  VelociraptorBaby:       { chest: [32, -5, 14], neck: [-25, 68, -20], head: [45, 38, -25], tail: [-41, -273, -0.5], fore: [12, -5, 0, 20], hind: [-80, -14, 98, -95, 50], lies: [28, 0, 12], mid: [-0.019, 0.149, 0.456], along: 129, seen: 45, lifts: 50 },
};
const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), partOf = (n) => (/^tail/.test(n) ? 'tail' : /^(neck|head|jaw)/.test(n) ? 'head' : /thigh|shin|foot|toes|^arm/.test(n) ? 'legs' : 'body');
const E = new THREE.Euler(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), A = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), turned = (q, t) => q.setFromEuler(E.set(t[0] * D, t[1] * D, t[2] * D, 'YXZ')), rests = new WeakMap();
// each bone as the model was made: its own turn, and its parent's, in the model's own axes
function restOf(M) {
  let r = rests.get(M); if (r) return r; r = new Map(); M.scene.updateMatrixWorld(true); const inv = M.scene.getWorldQuaternion(new THREE.Quaternion()).invert(); M.scene.traverse((o) => { if (o.isBone) r.set(o.name, { w: o.getWorldQuaternion(new THREE.Quaternion()).premultiply(inv), p: o.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(inv).invert(), at: o.position.clone(), part: partOf(o.name) }); }); rests.set(M, r); return r;
}
// a table's numbers -> each bone's own turn, by its name (plain: the test does the same with plain sums)
export function turnsOf(names, c) {
  const T = new Map(), all = (re) => names.filter((n) => re.test(n)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)), quad = names.includes('LF_thigh'), put = (n, v) => { if (names.includes(n)) T.set(n, v); }, share = (L, v, more = 0) => L.forEach((n, i) => { const w = L.length > 1 ? 1 + more * (2 * i / (L.length - 1) - 1) : 1; T.set(n, v.map((x) => x / L.length * w)); });
  put('root', c.lies); put('chest', c.chest); share(all(/^neck/), c.neck); put('head', c.head); share(all(/^tail/), [c.tail[0], c.tail[1], 0], c.tail[2]);
  for (const [s, q] of [['L', 1], ['R', -1]]) { const h = quad ? s + 'H_' : s + '_', [a, b, d] = quad ? [s + 'F_thigh', s + 'F_shin', s + 'F_foot'] : ['arm_' + s + '_up', 'arm_' + s + '_lo', 'arm_' + s + '_hand']; put(h + 'thigh', [c.hind[0], 0, c.hind[1] * q]); put(h + 'shin', [c.hind[2], 0, 0]); put(h + 'foot', [c.hind[3], 0, 0]); put(h + 'toes', [c.hind[4], 0, 0]); put(a, [c.fore[0], 0, c.fore[1] * q]); put(b, [c.fore[2], 0, 0]); put(d, [c.fore[3], 0, 0]); } return T;
}
const curls = new WeakMap(), ONE = new THREE.Vector3(1, 1, 1), NOT = [0, 0, 0];
function curlOf(M, c) { let q = curls.get(M); if (q && q.c === c) return q; const rest = restOf(M), T = turnsOf([...rest.keys()], c), own = new Map(); for (const [n, r] of rest) own.set(n, r.p.clone().multiply(turned(Q, T.get(n) || NOT)).multiply(r.w)); const chain = [...rest.keys()].filter((n) => /^neck/.test(n)).sort(); curls.set(M, q = { c, own, chain: [...chain, 'head'], base: turned(new THREE.Quaternion(), c.lies).multiply(turned(Q, c.chest)) }); return q; }
// ITS HEAD UP: the neck rises out of the ball, and the head at its end looks at the place. (each bone's turn is told against the body's own axes: up is up however the body lies)
function raised(B, C, rest, to, out) {
  B.o.updateWorldMatrix(true, false); const head = B.o.getObjectByName('head'); head.updateWorldMatrix(true, false); const at = B.o.worldToLocal(V.copy(to)).sub(B.o.worldToLocal(head.getWorldPosition(W))), yaw = clamp(Math.atan2(at.x, at.z) / D, -110, 130), pitch = clamp(-Math.atan2(at.y, Math.hypot(at.x, at.z)) / D, -50, 30), F = W.set(0, 0, 1).applyQuaternion(C.base), from = Math.atan2(F.x, F.z) / D, N = C.chain.length; A.copy(C.base);
  C.chain.forEach((n, i) => { const u = (i + 1) / N, t = turned(new THREE.Quaternion(), [i === N - 1 ? pitch : -C.c.lifts * Math.min(1, 2.2 * (1 - u) + 0.25), from + (yaw - from) * u, 0]), r = rest.get(n); out.set(n, r.p.clone().multiply(A.invert()).multiply(t).multiply(r.w)); A.copy(t); }); return out;
}
const lasts = new WeakMap(), up1 = new Map();
export function curlOn(B, how) {
  const bones = B.curls ||= (() => { const L = []; B.o.traverse((o) => { if (o.isBone) L.push(o); }); return L; })(), chest = bones.find((o) => o.name === 'chest'); if (!how) { if (chest) chest.scale.copy(ONE); B.curls = null; return false; }
  const c = how.table || CURL[B.M.name]; if (!c) return false; const rest = restOf(B.M), C = curlOf(B.M, c), k = typeof how.k === 'object' ? how.k : { head: how.k, body: how.k, legs: how.k, tail: how.k }, up = how.up || 0;
  // (a body small on the screen is not posed anew each frame: what was put on it the last time is taken off first, or it would curl more and more)
  for (const o of bones) { const l = lasts.get(o); if (l && l.on.equals(o.quaternion)) { o.quaternion.copy(l.off); o.position.copy(l.at); } else lasts.set(o, { on: l ? l.on : new THREE.Quaternion(), off: (l ? l.off : new THREE.Quaternion()).copy(o.quaternion), at: (l ? l.at : new THREE.Vector3()).copy(o.position) }); }
  const lay = (o, q, w) => { const r = rest.get(o.name); if (!r) return; o.quaternion.slerp(q, w); o.position.lerp(r.at, w); };
  for (const o of bones) { const r = rest.get(o.name); if (r) lay(o, C.own.get(o.name), k[r.part] ?? k.body); }
  if (up > 0 && how.to) { raised(B, C, rest, how.to, up1); C.chain.forEach((n, i) => { const o = bones.find((b) => b.name === n), w = clamp(up * 1.35 - 0.35 * i / C.chain.length, 0, 1) * (k.head ?? 1); if (o) o.quaternion.slerp(up1.get(n), w * w * (3 - 2 * w)); }); }
  if (chest) { const b = 1 + 0.028 * (how.breath || 0) * k.body; chest.scale.set(b, b, 1 + 0.012 * (how.breath || 0) * k.body); }
  for (const o of bones) { const l = lasts.get(o); if (l) l.on.copy(o.quaternion); } B.o.updateMatrixWorld(true); return true;
}
export function inEgg(model, scale, heading, out = {}) { const [x, y, z] = CURL[model].mid, s = Math.sin(heading), c = Math.cos(heading); out.x = (x * c + z * s) * scale; out.y = y * scale; out.z = (-x * s + z * c) * scale; return out; }
const middles = new WeakMap(); export function bellyOf(M) {
  if (middles.has(M)) return middles.get(M); M.scene.updateMatrixWorld(true); const inv = M.scene.matrixWorld.clone().invert(), at = (n) => { const o = M.scene.getObjectByName(n); return o ? o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv) : null; }, p = at('pelvis') || new THREE.Vector3(0, 0.3, 0), c = at('chest') || p, m = { x: 0, y: (p.y + c.y) / 2, z: (p.z + c.z) / 2, deep: 0.08 }; let low = m.y;
  M.scene.traverse((o) => { if (!o.isSkinnedMesh) return; const P = o.geometry.attributes.position, I = o.geometry.attributes.skinIndex, K = o.geometry.attributes.skinWeight, trunk = new Set(o.skeleton.bones.map((b, i) => (/^(pelvis|chest|root)$/.test(b.name) ? i : -1))); for (let i = 0; i < P.count; i += 2) { if (K.getX(i) < 0.6 || !trunk.has(I.getX(i))) continue; o.getVertexPosition(i, V); V.applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (Math.abs(V.z - m.z) < 0.16 && V.y < low) low = V.y; } }); m.deep = Math.max(0.03, m.y - low); middles.set(M, m); return m;
}
